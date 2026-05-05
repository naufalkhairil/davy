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


def _fetch_one_side(connector: BaseConnector, table: str) -> dict:
    return {c["column_name"]: c for c in connector.fetch_schema(table)}


def merge(src_schema: dict, tgt_schema: dict) -> dict:
    only_in_src = set(src_schema) - set(tgt_schema)
    only_in_tgt = set(tgt_schema) - set(src_schema)
    type_mismatches = [
        {"column": col, "source_type": normalize(src_schema[col]["data_type"]), "target_type": normalize(tgt_schema[col]["data_type"])}
        for col in set(src_schema) & set(tgt_schema)
        if normalize(src_schema[col]["data_type"]) != normalize(tgt_schema[col]["data_type"])
    ]
    return {
        "only_in_source": list(only_in_src),
        "only_in_target": list(only_in_tgt),
        "type_mismatches": type_mismatches,
        "passed": not only_in_src and not only_in_tgt and not type_mismatches,
    }


def run(src: BaseConnector, tgt: BaseConnector, src_table: str, tgt_table: str) -> dict:
    return merge(_fetch_one_side(src, src_table), _fetch_one_side(tgt, tgt_table))
