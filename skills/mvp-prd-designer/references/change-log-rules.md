# Change Log Rules

Every formal PRD must begin with a change-log table.

## Fixed Columns

| 变更日期 | 版本 | 变更内容 |
| --- | --- | --- |

## What Must Be Logged

Add a new row whenever any of these change:
- product direction
- MVP scope
- confirmed business rules
- selected prototype
- major interaction behavior
- architecture assumptions that affect implementation

## Update Order

Always update in this order:
1. change-log table
2. affected PRD sections
3. any related prototype or architecture notes

## Versioning Suggestions

- `v0.x` for planning and pre-build iterations
- `v1.0` when the MVP PRD is fully locked
- increment by one step per meaningful confirmed change, not per typo fix
