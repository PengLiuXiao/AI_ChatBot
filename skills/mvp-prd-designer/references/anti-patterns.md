# Anti-Patterns

Use this list to detect workflow drift.

## Product Process Failures

- Starting implementation before the user confirms a prototype
- Writing a final PRD before prototype selection
- Treating a temporary build or draft as the confirmed solution
- Accepting all requested features into MVP without pushback
- Confusing “interesting” with “essential for validation”

## Discovery Failures

- Skipping repo exploration and assuming the system is greenfield
- Ignoring compatibility constraints in an existing codebase
- Writing architecture before product logic is stable
- Failing to identify the single value the MVP is meant to validate

## Documentation Failures

- Listing features without business rules
- Listing business rules without data contracts
- Changing confirmed requirements without updating the change log
- Updating the prototype without syncing related PRD sections

## UX Failures

- Drawing layouts without explaining the interaction model
- Hiding the core product mental model in the UI
- Making advanced controls too visible or too invisible without intent
- Letting the interface drift away from the confirmed business rule
