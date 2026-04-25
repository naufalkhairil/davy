from fastapi import APIRouter
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from datetime import datetime

router = APIRouter(prefix="/report", tags=["report"])

PASS = "✅"
FAIL = "❌"


class ReportRequest(BaseModel):
    results: list[dict]


@router.post("", response_class=PlainTextResponse)
def generate_report(body: ReportRequest):
    lines = [f"# Data Validation Report", f"Generated: {datetime.now().isoformat()}", ""]

    # Summary table
    lines += [
        "## Summary",
        "| Table Pair | Schema | Row Count | PK Integrity | Aggregates | Null Rate | Status |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in body.results:
        status = PASS if r["passed"] else FAIL
        lines.append(
            f"| {r['src_table']} vs {r['tgt_table']} "
            f"| {_p(r['schema'])} | {_p(r['row_count'])} "
            f"| {_p(r['pk_integrity'])} | {_p(r['aggregates'])} "
            f"| {_p(r['null_rate'])} | {'PASS' if r['passed'] else 'FAIL'} |"
        )

    # Detail sections
    for r in body.results:
        lines += ["", f"## Detail: {r['src_table']} vs {r['tgt_table']}"]

        rc = r["row_count"]
        lines += [
            "### Row Count",
            f"- Source: {rc['source']:,}",
            f"- Target: {rc['target']:,}",
            f"- Delta: {rc['delta']:,} rows {_p(rc)}",
        ]

        pk = r["pk_integrity"]
        lines += [
            "### Primary Key Integrity",
            f"- Missing in target: {pk['missing_in_target']} {_p({'passed': pk['missing_in_target'] == 0})}",
            f"- Missing in source: {pk['missing_in_source']} {_p({'passed': pk['missing_in_source'] == 0})}",
        ]
        if pk["missing_in_target_sample"]:
            lines.append(f"- Sample missing in target: {pk['missing_in_target_sample']}")

        agg = r["aggregates"]
        lines.append(f"### Aggregate Check (column: {agg['column']})")
        for metric, vals in agg["checks"].items():
            lines.append(
                f"- {metric.upper()} — Source: {vals['source']} | Target: {vals['target']} "
                f"| Delta: {vals['delta']} {_p(vals)}"
            )

        nr = r["null_rate"]
        lines.append("### Null Rate")
        for col, vals in nr["columns"].items():
            lines.append(
                f"- {col}: Source {vals['source_null_rate']:.2%} | Target {vals['target_null_rate']:.2%} {_p(vals)}"
            )

        sc = r["schema"]
        lines.append("### Schema Comparison")
        if sc["only_in_source"]:
            lines.append(f"- Only in source: {sc['only_in_source']}")
        if sc["only_in_target"]:
            lines.append(f"- Only in target: {sc['only_in_target']}")
        if sc["type_mismatches"]:
            for m in sc["type_mismatches"]:
                lines.append(f"- Type mismatch on `{m['column']}`: {m['source_type']} vs {m['target_type']} {FAIL}")
        if sc["passed"]:
            lines.append(f"- Schemas match {PASS}")

    return "\n".join(lines)


def _p(r: dict) -> str:
    return PASS if r.get("passed") else FAIL
