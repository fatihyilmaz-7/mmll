import os
import re
import json

BASE_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab"
DOCS_DIR = os.path.join(BASE_DIR, "docs")
PLAN_DIR = os.path.join(DOCS_DIR, "plan")
TASKS_DIR = os.path.join(PLAN_DIR, "tasks")
ASSETS_DIR = os.path.join(BASE_DIR, "assets", "event-defaults")
SCRIPTS_DIR = os.path.join(BASE_DIR, "scripts")

os.makedirs(TASKS_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(SCRIPTS_DIR, exist_ok=True)

print("Starting generation of all Plan System assets and documentation...")
