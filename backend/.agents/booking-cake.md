# Booking Cake Project Rules

## Source of Truth

The primary product requirements are defined in:

@PRD-Booking-Cake.md

Always consult the relevant section of the PRD before implementing
or modifying product functionality.

The PRD is the source of truth for:
- Product requirements
- Business rules
- User roles
- User flows
- Database requirements
- Security requirements
- Acceptance criteria
- UI/UX requirements

Do not silently change or invent business rules defined in the PRD.

---

## Development Rules

Before implementing a feature:

1. Read the relevant section of `PRD-Booking-Cake.md`.
2. Inspect the existing codebase before making changes.
3. Reuse existing components and utilities when appropriate.
4. Do not unnecessarily rewrite existing code.
5. Keep business logic separated from presentation logic.
6. Validate important business rules on the backend/database.
7. Consider authorization, security, and data integrity.
8. Handle loading, error, empty, and success states.
9. Test the implementation after making changes.

---

## Important Business Rules

The following rules are especially important:

- There are three roles: Owner, Cashier, and Customer.
- Ready Stock uses physical stock.
- Ready Stock quantity cannot exceed available stock.
- Pre-order can be selected even when Ready Stock is available.
- Pre-order is limited by production capacity, not Ready Stock.
- Custom Cake requires Owner review and quotation.
- DP is 50% of the total order.
- Payment status and order status are separate.
- Customer can only access their own data.
- Cashier cannot manage products or system configuration.
- Owner has full administrative access.
- Critical stock, capacity, payment, and status rules must be validated server-side/database-side.

These rules are defined in detail in `PRD-Booking-Cake.md`.

---

## UI/UX Direction

The visual direction is:

Modern Luxury Patisserie

Design characteristics:

- Premium
- Elegant
- Clean
- Warm
- Minimalist
- Sophisticated

The implementation must follow the color palette, typography,
component guidelines, responsive requirements, and design consistency
defined in the PRD.

Do not introduce a visual direction that conflicts with the PRD.

---

## Technical Stack

Frontend:
- React.js
- TypeScript
- Tailwind CSS

Backend:
- Node.js
- Express.js
- TypeScript

Backend services:
- Supabase
- PostgreSQL
- Supabase Auth
- Supabase Storage

---

## Implementation Principle

The PRD defines WHAT the product must do.

This rule file defines HOW the AI Agent should approach the implementation.

If a request conflicts with the PRD:

1. Identify the conflict.
2. Explain the conflict.
3. Do not silently override the PRD.
4. Ask for clarification when necessary.

If the PRD does not define something, state the assumption
before implementing it.