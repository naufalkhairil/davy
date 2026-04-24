# Cross-DB type equivalence map
TYPE_MAP = {
    "int": {"integer", "int", "int4", "int8", "bigint", "smallint", "tinyint"},
    "float": {"float", "double", "real", "numeric", "decimal", "float4", "float8"},
    "string": {"varchar", "text", "char", "character varying", "nvarchar", "string"},
    "bool": {"bool", "boolean", "tinyint(1)"},
    "date": {"date"},
    "datetime": {"datetime", "timestamp", "timestamp without time zone", "timestamp with time zone"},
}

_REVERSE = {v: k for k, vals in TYPE_MAP.items() for v in vals}


def normalize(t: str) -> str:
    return _REVERSE.get(t.lower().split("(")[0].strip(), t.lower())


from connectors.base import BaseConnector


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str) -> dict:
    src_schema = {c["column_name"]: c for c in src.fetch_schema(src_table)}
    tgt_schema = {c["column_name"]: c for c in tgt.fetch_schema(tgt_table)}

    only_in_src = set(src_schema) - set(tgt_schema)
    only_in_tgt = set(tgt_schema) - set(src_schema)
    type_mismatches = []

    for col in set(src_schema) & set(tgt_schema):
        st = normalize(src_schema[col]["data_type"])
        tt = normalize(tgt_schema[col]["data_type"])
        if st != tt:
            type_mismatches.append({"column": col, "source_type": st, "target_type": tt})

    passed = not only_in_src and not only_in_tgt and not type_mismatches
    return {
        "only_in_source": list(only_in_src),
        "only_in_target": list(only_in_tgt),
        "type_mismatches": type_mismatches,
        "passed": passed,
    }
