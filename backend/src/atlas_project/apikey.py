import asyncio, csv, hashlib, json, os, random, time
from dataclasses import dataclass
from datetime import datetime, UTC
from pathlib import Path
from typing import Any, AsyncIterator, Literal, Protocol, TypeVar

import httpx, openai, tiktoken
import pandas as pd
from openai import AsyncOpenAI, OpenAI
from pydantic import BaseModel, ConfigDict, Field, SecretStr, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent
load_dotenv(BACKEND_ROOT / ".env")

if "ATLAS_LLM_API_KEY" not in os.environ:
    import getpass
    os.environ["ATLAS_LLM_API_KEY"] = getpass.getpass("OpenAI API key: ")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ROOT / ".env", env_prefix="ATLAS_")
    llm_base_url: str = "https://api.openai.com/v1"    # OpenAI; any OpenAI-compatible URL also works
    llm_api_key: SecretStr                             # required: no default in code
    llm_model: str = "gpt-4o-mini"

settings = Settings()
print(settings)                                        # the key prints masked
print("openai SDK", openai.__version__)

def client_kwargs(s: Settings) -> dict:
    return dict(base_url=s.llm_base_url, api_key=s.llm_api_key.get_secret_value(),
                timeout=20.0,                          # the SDK default is 10 minutes
                max_retries=2)                         # network errors, 408, 409, 429, 5xx

llm = OpenAI(**client_kwargs(settings))
allm = AsyncOpenAI(**client_kwargs(settings))
MODEL = settings.llm_model

#@title Sample data: data/raw/tickets.csv (30 realistic tickets)
DATA = PROJECT_ROOT / "data"; (DATA / "raw").mkdir(parents=True, exist_ok=True)
TICKETS = [
    "VPN drops every 10 minutes since the 2.4 update. Priya in Finance can't finish month-end close.",
    "Payroll system shows the wrong bank account for 40 employees after yesterday's migration. Salaries run Friday.",
    "Printer on floor 3 (HP LaserJet M507) jams on every double-sided job.",
    "Customer Acme Ltd was charged twice for invoice INV-2207. They want a refund today.",
    "Outlook crashes when opening attachments larger than 10 MB. Happens to Rahul and two others.",
    "Das VPN bricht alle zehn Minuten ab, seit dem Update auf Version 2.4.",
    "New joiner Meera has no access to Jira or Confluence. Start date was Monday.",
    "The checkout page returns HTTP 500 for all users in the EU region. Revenue impact is ongoing.",
    "Teams calls freeze after 20 minutes on the Wi-Fi in building B.",
    "Please reset MFA for Arjun; he lost his phone.",
    "Billing dashboard shows last month's figures instead of this month's for customer Globex.",
    "SSO login loops back to the login page in Chrome but works in Firefox.",
    "Laptop battery swells on Dell Latitude 7420, asset LT-4471. User reports it is hot.",
    "Export to CSV in the reporting tool cuts off after 10,000 rows.",
    "All production databases are unreachable. Incident declared. Every customer is affected.",
    "Request to add the marketing team to the shared drive 'Campaigns 2026'.",
    "Customer Initech reports that invoices are emailed with a blank PDF attachment.",
    "Password reset emails arrive after 30 minutes instead of instantly.",
    "Zoom room in Mumbai office has no audio from the ceiling mics.",
    "API rate limit errors (429) from the payments provider since 09:00; orders are queuing.",
    "Can someone explain how to book annual leave in the new HR portal?",
    "Antivirus flags our internal build tool as malware and deletes it on developer laptops.",
    "Wi-Fi guest network password needs changing for the quarterly rotation.",
    "The mobile app crashes on Android 15 when the user taps 'Pay now'.",
    "Customer Umbrella Corp cannot download their contract from the portal: 403 Forbidden.",
    "Shared calendar for the support rota stopped syncing to phones.",
    "Disk space on build server BLD-02 is at 98%; nightly builds failed.",
    "Need a licence for Adobe Acrobat Pro for Sanjay in Legal.",
    "Report emails from the BI tool go to spam for all external recipients.",
    "Office door badge readers on floor 5 reject every card since this morning.",
]
with (DATA / "raw" / "tickets.csv").open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["id", "text"])
    for i, t in enumerate(TICKETS, start=1001):
        w.writerow([i, t])
tickets = pd.read_csv(DATA / "raw" / "tickets.csv")
print(len(tickets), "tickets"); tickets.head(3)