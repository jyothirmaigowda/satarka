#!/usr/bin/env python3
"""
SATARKA AI — Synthetic Data Generator
Generates OCDS-aligned tender data with injected anomalies for demo.
Outputs to public/data/tenders.json for Next.js static import.
"""

import json
import random
from datetime import date, timedelta
from typing import Any
from faker import Faker

# Deterministic seed for reproducibility
random.seed(42)
Faker.seed(42)
fake = Faker("en_IN")

# ============================================================
# CONFIGURATION
# ============================================================
NUM_TENDERS = 500
DEPARTMENTS = [
    "Public Works Department",
    "Irrigation & Water Resources",
    "Urban Development",
    "Health & Family Welfare",
    "Education Department",
    "Rural Development",
    "Power & Energy",
    "Transport Department",
]
CATEGORIES = [
    "Roads & Highways",
    "Buildings & Infrastructure",
    "Water Supply & Sanitation",
    "Electrical Works",
    "Medical Equipment",
    "IT & Software",
    "Consultancy Services",
    "Vehicle Procurement",
]
FINANCIAL_YEARS = ["2023-24", "2024-25", "2025-26"]
STATUSES = ["published", "bidding", "evaluation", "awarded", "active", "completed", "cancelled"]
RISK_BANDS = ["Low", "Medium", "High", "Critical"]

# Collusion rings (injected anomalies)
COLLUSION_RINGS = [
    {
        "name": "Apex Ring",
        "director_id": "DIN-094812",
        "address": "44, Industrial Area, Phase 2, Bengaluru",
        "vendors": ["Apex Infra Pvt Ltd", "Apex Infrastructure", "Zenith Builders", "Prime Contractors"],
    },
    {
        "name": "Metro Ring",
        "director_id": "DIN-072156",
        "address": "12, MG Road, Commercial Complex, Mumbai",
        "vendors": ["Metro Constructions", "Metro Infra Projects", "Urban Developers Ltd", "City Builders"],
    },
    {
        "name": "Greenfield Ring",
        "director_id": "DIN-088934",
        "address": "88, Tech Park, Whitefield, Bengaluru",
        "vendors": ["Greenfield Engineers", "Greenfield Infra", "Eco Build Systems", "Sustainable Structures"],
    },
]

# Citizen complaint clusters (injected)
CITIZEN_CLUSTERS = [
    {
        "tender_ids": ["PWD-2025-0842", "PWD-2025-0843", "PWD-2025-0844"],
        "location": "NH-48, Sector 12-15, Bengaluru",
        "issue": "Road work incomplete, poor quality material used",
        "count": 5,
    },
    {
        "tender_ids": ["IRR-2024-0156", "IRR-2024-0157"],
        "location": "Cauvery Canal, Mandya District",
        "issue": "Canal lining cracked within 6 months",
        "count": 4,
    },
    {
        "tender_ids": ["URB-2025-0234"],
        "location": "Whitefield Main Road, Bengaluru",
        "issue": "Storm water drain collapsed after first rain",
        "count": 6,
    },
]

# Legitimate high-cost specialty tenders (benign)
BENIGN_HIGH_COST = [
    {
        "tender_id": "PWD-2024-0999",
        "reason": "Specialty tunnel boring — TBM procurement + geological risk premium",
        "multiplier": 2.3,
    },
    {
        "tender_id": "HEA-2025-0777",
        "reason": "Proton therapy cancer center — imported equipment + radiation shielding",
        "multiplier": 3.1,
    },
]

# ============================================================
# HELPER FUNCTIONS
# ============================================================
def rand_date(start: date, end: date) -> str:
    """Random date between start and end as ISO string."""
    delta = end - start
    return (start + timedelta(days=random.randint(0, delta.days))).isoformat()


def fy_date_range(fy: str) -> tuple[date, date]:
    """Return (start, end) dates for a financial year (Apr-Mar)."""
    year = int(fy.split("-")[0])
    return date(year, 4, 1), date(year + 1, 3, 31)


def generate_vendor_name(ring: dict | None = None) -> str:
    """Generate vendor name, optionally from a collusion ring."""
    if ring and random.random() < 0.7:
        return random.choice(ring["vendors"])
    prefixes = ["Sri", "M/s", "Jai", "Shree", "Om", "Vijay", "Reliable", "Premier", "Elite", "Supreme"]
    suffixes = ["Infra", "Constructions", "Builders", "Engineers", "Projects", "Developers", "Contractors", "Associates"]
    entities = ["Pvt Ltd", "Ltd", "LLP", "Private Limited", "Limited"]
    return f"{random.choice(prefixes)} {random.choice(suffixes)} {random.choice(entities)}"


def generate_director_id() -> str:
    return f"DIN-{random.randint(100000, 999999)}"


def generate_address() -> str:
    areas = ["Industrial Area", "Commercial Complex", "Tech Park", "Business District", "SEZ", "Export Zone"]
    cities = ["Bengaluru", "Mumbai", "Delhi", "Chennai", "Hyderabad", "Pune", "Kolkata", "Ahmedabad"]
    return f"{random.randint(1, 999)}, {random.choice(areas)}, {random.choice(cities)}"


def generate_gstin() -> str:
    state_codes = ["29", "27", "07", "33", "36", "24", "19", "06"]
    return f"{random.choice(state_codes)}AAAAA{random.randint(1000, 9999)}A{random.randint(1, 9)}Z{random.randint(1, 9)}"


def generate_pan() -> str:
    return f"{''.join(random.choices('ABCDEFGHIJKLMNOPQRSTUVWXYZ', k=5))}{random.randint(1000, 9999)}{random.choice('ABCDEFGHIJKLMNOPQRSTUVWXYZ')}"


def generate_udyam() -> str:
    return f"UDYAM-{random.choice(['KA', 'MH', 'DL', 'TN', 'TG', 'PN', 'WB', 'GJ'])}-{random.randint(10000000, 99999999)}"


# ============================================================
# MAIN GENERATION
# ============================================================
def generate_vendors() -> list[dict[str, Any]]:
    """Generate vendor master data including collusion ring members."""
    vendors = []
    vendor_id = 1

    # Add collusion ring vendors first
    for ring in COLLUSION_RINGS:
        for vname in ring["vendors"]:
            vendors.append({
                "id": f"VEND-{vendor_id:03d}",
                "name": vname,
                "canonical_name": vname.split(" ")[0] + " " + vname.split(" ")[1],  # Simplified canonical
                "registered_address": ring["address"],
                "directors": [ring["director_id"]],
                "contacts": [f"+91-{random.randint(7000000000, 9999999999)}", f"{vname.lower().replace(' ', '')}@email.com"],
                "gstin": generate_gstin(),
                "pan": generate_pan(),
                "udyam": generate_udyam(),
                "is_suspicious": True,
                "ring": ring["name"],
            })
            vendor_id += 1

    # Add normal vendors
    for _ in range(150):
        vname = generate_vendor_name()
        vendors.append({
            "id": f"VEND-{vendor_id:03d}",
            "name": vname,
            "canonical_name": vname.split(" ")[0] + " " + vname.split(" ")[1],
            "registered_address": generate_address(),
            "directors": [generate_director_id() for _ in range(random.randint(1, 3))],
            "contacts": [f"+91-{random.randint(7000000000, 9999999999)}"],
            "gstin": generate_gstin(),
            "pan": generate_pan(),
            "udyam": generate_udyam(),
            "is_suspicious": False,
            "ring": None,
        })
        vendor_id += 1

    return vendors


def generate_tenders(vendors: list[dict]) -> list[dict[str, Any]]:
    """Generate tender data with bids, amendments, payments, citizen reports."""
    tenders = []
    suspicious_vendors = [v for v in vendors if v["is_suspicious"]]
    normal_vendors = [v for v in vendors if not v["is_suspicious"]]

    for i in range(NUM_TENDERS):
        dept = random.choice(DEPARTMENTS)
        category = random.choice(CATEGORIES)
        fy = random.choice(FINANCIAL_YEARS)
        fy_start, fy_end = fy_date_range(fy)

        # Base estimated value by category
        base_values = {
            "Roads & Highways": (5000000, 50000000),
            "Buildings & Infrastructure": (10000000, 100000000),
            "Water Supply & Sanitation": (3000000, 30000000),
            "Electrical Works": (2000000, 20000000),
            "Medical Equipment": (1000000, 50000000),
            "IT & Software": (500000, 20000000),
            "Consultancy Services": (1000000, 10000000),
            "Vehicle Procurement": (5000000, 50000000),
        }
        est_min, est_max = base_values.get(category, (1000000, 10000000))
        estimated_value = random.randint(est_min, est_max)

        # Dates
        published_date = rand_date(fy_start, fy_end - timedelta(days=60))
        bid_deadline = rand_date(date.fromisoformat(published_date) + timedelta(days=15), fy_end - timedelta(days=30))
        awarded_date = rand_date(date.fromisoformat(bid_deadline) + timedelta(days=10), fy_end)

        # Determine if this tender is part of injected anomaly
        is_collusion = random.random() < 0.08  # ~40 tenders in collusion
        is_citizen_cluster = any(tid.startswith(f"{dept[:3].upper()}-{fy.split('-')[0]}") for tid in sum([c["tender_ids"] for c in CITIZEN_CLUSTERS], []))
        is_benign_high_cost = any(tid.startswith(f"{dept[:3].upper()}-{fy.split('-')[0]}") for tid in [b["tender_id"] for b in BENIGN_HIGH_COST])

        # Generate bids
        num_bidders = random.randint(1, 8)
        bids = []
        winner_idx = 0

        if is_collusion and suspicious_vendors:
            # Collusion: ring members bid, one wins low, others high (cover bids)
            ring = random.choice(COLLUSION_RINGS)
            ring_vendors = [v for v in suspicious_vendors if v["ring"] == ring["name"]]
            selected = random.sample(ring_vendors, min(len(ring_vendors), num_bidders))
            winner = selected[0]
            winner_bid = estimated_value * random.uniform(0.95, 0.98)  # Slightly below estimate
            for j, v in enumerate(selected):
                if v == winner:
                    bid_amount = winner_bid
                    is_winner = True
                    winner_idx = j
                else:
                    bid_amount = estimated_value * random.uniform(1.15, 1.40)  # Cover bids
                    is_winner = False
                bids.append({
                    "bidId": f"BID-{i:04d}-{j:02d}",
                    "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                    "supplier": {"id": v["id"], "name": v["name"]},
                    "value": {"amount": round(bid_amount, 2), "currency": "INR"},
                    "isWinner": is_winner,
                    "technicalScore": random.randint(70, 100),
                    "financialScore": random.randint(70, 100),
                })
        else:
            # Normal bidding
            selected = random.sample(normal_vendors, min(len(normal_vendors), num_bidders))
            winner = selected[0]
            for j, v in enumerate(selected):
                bid_amount = estimated_value * random.uniform(0.90, 1.25)
                is_winner = (v == winner)
                if is_winner:
                    winner_idx = j
                bids.append({
                    "bidId": f"BID-{i:04d}-{j:02d}",
                    "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                    "supplier": {"id": v["id"], "name": v["name"]},
                    "value": {"amount": round(bid_amount, 2), "currency": "INR"},
                    "isWinner": is_winner,
                    "technicalScore": random.randint(60, 100),
                    "financialScore": random.randint(60, 100),
                })

        # Amendments (some with spikes)
        amendments = []
        current_value = bids[winner_idx]["value"]["amount"]
        num_amendments = random.randint(0, 3)
        for a in range(num_amendments):
            if is_collusion and a == 0 and random.random() < 0.6:
                # Post-award spike for collusion tenders
                new_value = current_value * random.uniform(1.35, 2.5)
                justification = random.choice([
                    "Scope extension approved by competent authority",
                    "Bitumen price escalation as per contract clause",
                    "Additional quantities due to site conditions",
                    "Statutory tax revision impact",
                ])
            else:
                new_value = current_value * random.uniform(1.0, 1.15)
                justification = random.choice([
                    "Minor scope adjustment",
                    "Material price variation",
                    "Design change requirement",
                ])
            amendments.append({
                "id": f"AMD-{i:04d}-{a:02d}",
                "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                "date": rand_date(date.fromisoformat(awarded_date), fy_end),
                "originalValue": {"amount": round(current_value, 2), "currency": "INR"},
                "revisedValue": {"amount": round(new_value, 2), "currency": "INR"},
                "justification": justification,
            })
            current_value = new_value

        # Payments
        payments = []
        paid_to_date = 0
        num_payments = random.randint(1, 5)
        for p in range(num_payments):
            amount = current_value * random.uniform(0.15, 0.35)
            paid_to_date += amount
            payments.append({
                "id": f"PAY-{i:04d}-{p:02d}",
                "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                "date": rand_date(date.fromisoformat(awarded_date), fy_end),
                "amount": {"amount": round(amount, 2), "currency": "INR"},
                "milestone": f"Milestone {p+1}",
                "status": "paid",
            })

        # Citizen reports
        citizen_reports = []
        cluster = next((c for c in CITIZEN_CLUSTERS if f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}" in c["tender_ids"]), None)
        if cluster:
            for _ in range(cluster["count"]):
                citizen_reports.append({
                    "id": f"CIT-{i:04d}-{random.randint(100, 999)}",
                    "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                    "date": rand_date(date.fromisoformat(awarded_date), fy_end),
                    "issueType": random.choice(["quality", "delay", "corruption", "safety", "environment"]),
                    "description": cluster["issue"],
                    "location": cluster["location"],
                    "language": random.choice(["en", "hi", "kn", "ta", "te"]),
                    "mediaUrls": [f"https://example.com/photo/{random.randint(1000,9999)}.jpg"] if random.random() < 0.3 else [],
                    "isClustered": True,
                    "clusterSize": cluster["count"],
                })
        elif random.random() < 0.05:  # Random isolated complaints
            citizen_reports.append({
                "id": f"CIT-{i:04d}-{random.randint(100, 999)}",
                "tenderId": f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}",
                "date": rand_date(date.fromisoformat(awarded_date), fy_end),
                "issueType": random.choice(["quality", "delay", "corruption", "safety", "environment"]),
                "description": fake.sentence(),
                "location": fake.address(),
                "language": random.choice(["en", "hi", "kn", "ta", "te"]),
                "mediaUrls": [],
                "isClustered": False,
                "clusterSize": 1,
            })

        # Risk scoring (simplified heuristic for demo)
        risk_score = 0
        signals = []
        benign_checks = []

        if is_collusion:
            risk_score += 40
            signals.append("shared_director_address")
            signals.append("cover_bidding_pattern")
        if amendments and any(a["revisedValue"]["amount"] > a["originalValue"]["amount"] * 1.3 for a in amendments):
            risk_score += 25
            signals.append("amendment_spike")
            # Benign check
            for a in amendments:
                if "bitumen" in a["justification"].lower():
                    benign_checks.append("Bitumen price index rose 12% YoY — check contract escalation clause")
                elif "scope" in a["justification"].lower():
                    benign_checks.append("Scope extension approved — verify necessity and competitive pricing")
        if citizen_reports and any(r["isClustered"] for r in citizen_reports):
            risk_score += 20
            signals.append("citizen_complaint_cluster")
        if num_bidders == 1:
            risk_score += 10
            signals.append("single_bidder")
        if any(b["value"]["amount"] > estimated_value * 1.3 for b in bids):
            risk_score += 10
            signals.append("high_bid_spread")

        # Benign high-cost adjustment
        if is_benign_high_cost:
            tid = f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}"
            benign = next((b for b in BENIGN_HIGH_COST if b["tender_id"] == tid), None)
            if benign:
                benign_checks.append(benign["reason"])
                risk_score = max(0, risk_score - 15)

        risk_score = min(100, risk_score)
        if risk_score <= 30:
            risk_band = "Low"
        elif risk_score <= 60:
            risk_band = "Medium"
        elif risk_score <= 80:
            risk_band = "High"
        else:
            risk_band = "Critical"

        tender_id = f"{dept[:3].upper()}-{fy.split('-')[0]}-{i:04d}"
        tenders.append({
            "id": tender_id,
            "title": f"{category} — {fake.street_name()} {fake.building_number()}",
            "department": dept,
            "category": category,
            "financialYear": fy,
            "estimatedValue": estimated_value,
            "currency": "INR",
            "status": random.choice(["awarded", "active", "completed"]),
            "dates": {
                "published": published_date,
                "bidDeadline": bid_deadline,
                "awarded": awarded_date,
            },
            "buyer": {"name": f"{dept} Karnataka", "id": f"IN-KA-{dept[:3].upper()}"},
            "awards": [{
                "bidId": bids[winner_idx]["bidId"],
                "supplier": bids[winner_idx]["supplier"],
                "value": bids[winner_idx]["value"],
                "date": awarded_date,
            }] if bids else [],
            "bids": bids,
            "amendments": amendments,
            "payments": payments,
            "citizenReports": citizen_reports,
            "riskScore": risk_score,
            "riskBand": risk_band,
            "signals": signals,
            "benignChecks": benign_checks,
            "sourceRef": {
                "tenderNotice": f"pdfs/{tender_id}_notice.pdf",
                "bidSheet": f"excels/{tender_id}_bids.xlsx",
                "awardLetter": f"pdfs/{tender_id}_award.pdf",
                "amendments": f"pdfs/{tender_id}_amendments.pdf",
                "payments": f"excels/{tender_id}_payments.xlsx",
            },
        })

    return tenders


def main():
    print("Generating vendors...")
    vendors = generate_vendors()
    print(f"  Generated {len(vendors)} vendors ({sum(1 for v in vendors if v['is_suspicious'])} suspicious)")

    print("Generating tenders...")
    tenders = generate_tenders(vendors)
    print(f"  Generated {len(tenders)} tenders")

    # Stats
    risk_counts = {band: sum(1 for t in tenders if t["riskBand"] == band) for band in RISK_BANDS}
    print(f"  Risk distribution: {risk_counts}")

    collusion_count = sum(1 for t in tenders if "shared_director_address" in t["signals"])
    citizen_cluster_count = sum(1 for t in tenders if "citizen_complaint_cluster" in t["signals"])
    print(f"  Collusion tenders: {collusion_count}")
    print(f"  Citizen cluster tenders: {citizen_cluster_count}")

    output = {
        "meta": {
            "generatedAt": date.today().isoformat(),
            "totalTenders": len(tenders),
            "totalVendors": len(vendors),
            "financialYears": FINANCIAL_YEARS,
            "departments": DEPARTMENTS,
            "categories": CATEGORIES,
        },
        "tenders": tenders,
        "vendors": vendors,
    }

    import os
    output_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "data", "tenders.json")
    with open(output_path, "w") as f:
        json.dump(output, f, separators=(",", ":"))
    print(f"Written to {output_path} ({len(json.dumps(output)) / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()