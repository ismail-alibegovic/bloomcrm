-- CreateIndex
CREATE INDEX "Appointment_clinicId_patientId_status_startTime_idx" ON "Appointment"("clinicId", "patientId", "status", "startTime");

-- CreateIndex
CREATE INDEX "Invoice_clinicId_issuedAt_idx" ON "Invoice"("clinicId", "issuedAt");

-- CreateIndex
CREATE INDEX "Notification_clinicId_createdAt_idx" ON "Notification"("clinicId", "createdAt" DESC);
