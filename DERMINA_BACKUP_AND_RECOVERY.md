# DERMINA backup and recovery

## Principles

The managed MySQL database is shared and contains business records. Backups must be created through the approved managed-database process or a reviewed export into protected storage. Never overwrite an existing backup, commit secrets, or use a production export as a test fixture.

## Minimum backup set

- Database schema and migration journal.
- Products, images metadata, categories, delivery zones, store settings, policies, promotions, and homepage content.
- Customers, orders, order items, payments, inventory movements, users, and audit logs according to the business retention policy.
- Owner-approved media/object-storage inventory and its URL mapping.
- Repository commit SHA and deployment configuration, excluding secret values.

## Before a migration or release

1. Record the current application commit and migration journal.
2. Create a timestamped backup in protected storage without deleting older backups.
3. Verify the backup exists, is readable, has the expected table set, and is access-controlled.
4. Record the backup identifier in the change record.
5. Perform the additive migration during an approved window.
6. Verify the schema, health endpoint, and key read-only queries.

## Restore rehearsal

Use an isolated disposable database or managed restore environment. Restore a non-production copy, verify migration history, run read-only integrity checks, and execute safe checkout/idempotency/cancellation tests using synthetic fixtures. Never run those writes against the shared production database.

## Incident recovery

- Freeze publication and business-data writes if integrity is uncertain.
- Preserve timestamps, commit SHA, migration state, and redacted logs.
- Decide whether an application rollback, database point-in-time restore, or targeted owner-approved correction is appropriate.
- Reconcile orders, payments, stock, inventory movements, and audit logs after restore.
- Rotate any credential suspected to be exposed.
- Document customer-impact assessment and owner approval before resuming operations.

## Token and privacy handling

Order access tokens are bearer credentials. Do not include them in backups outside the protected orders record, logs, analytics, screenshots, or support tickets. Public order responses intentionally omit customer contact and delivery data.
