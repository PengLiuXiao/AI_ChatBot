# Prototype Rules

## When to Produce Prototypes

Only after the roadmap is confirmed:
- Mission
- Persona
- MVP
- Future Releases
- Business Rules
- Data Contract

Do not produce prototypes while the product direction is still unstable.

## Prototype Output Requirements

Always output exactly 3 ASCII concept prototypes for MVP only.

Each prototype must differ meaningfully in at least one of:
- information architecture
- navigation model
- interaction emphasis
- visibility of advanced controls
- representation of the core business rule

Each prototype must include:
- title
- ASCII diagram
- design idea
- who it fits
- strengths
- tradeoffs

## Confirmation Gate

Before the user picks one prototype:
- no implementation
- no final `Prd.md`
- no treating any draft as final

After the user picks one prototype:
- treat that prototype as the only confirmed direction
- carry it forward into `Prd.md`

## Revision Rules

If the user modifies the selected prototype later:
- update the change log first
- then update the ASCII prototype
- then update any affected design notes, business rules, or architecture notes

If the user adds UI state changes, such as open/closed drawers:
- include both states if needed for implementation clarity
- state which view is the default state
