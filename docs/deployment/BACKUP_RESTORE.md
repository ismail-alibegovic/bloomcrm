# Backup & Restore Procedure — Dentora

## 1. Database Backup (PostgreSQL 17)
Perform automated daily logical backups (`pg_dump` custom format) + encrypted off-site replication:

```bash
# Docker Compose deployment
docker compose exec -T db pg_dump -U dentora -d dentora -Fc > "dentora-db-$(date +%F-%H%M).dump"
```

## 2. Private Document Storage Backup
Back up the `STORAGE_ROOT` volume (`dentora_storage`) alongside the database snapshot so `PatientDocument.storageKey` references stay synchronized:

```bash
docker run --rm -v dentora_storage:/data -v "$(pwd)":/backup alpine \
  tar czf "/backup/dentora-storage-$(date +%F-%H%M).tar.gz" -C /data .
```

## 3. Restore Verification Drill
Test restores regularly in an isolated staging environment:

```bash
# Restore database
cat dentora-db-YYYY-MM-DD.dump | docker compose exec -T db pg_restore -U dentora -d dentora --clean --if-exists

# Restore private storage
docker run --rm -v dentora_storage:/data -v "$(pwd)":/backup alpine \
  tar xzf "/backup/dentora-storage-YYYY-MM-DD.tar.gz" -C /data
```
