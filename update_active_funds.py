import requests
import json
from core.extensions import normalize_scheme_category

print("Downloading live active funds from AMFI...")
r = requests.get('https://www.amfiindia.com/spages/NAVAll.txt')
lines = r.text.split('\n')
schemes_list = []
for line in lines:
    parts = line.split(';')
    if len(parts) >= 6 and parts[0].strip().isdigit():
        code = parts[0].strip()
        name = parts[3].strip()
        plan = parts[4].strip()
        opt = parts[5].strip()
        
        full_name = name
        if plan and plan not in full_name:
            full_name += f" - {plan}"
        if opt and opt not in full_name:
            full_name += f" - {opt}"
            
        schemes_list.append({
            "code": code,
            "name": full_name,
            "category": normalize_scheme_category('', full_name),
        })

with open('active_funds.json', 'w', encoding='utf-8') as f:
    json.dump(schemes_list, f)

print(f"Success! Saved {len(schemes_list)} active, usable funds to active_funds.json")
