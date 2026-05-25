ALTER TABLE vehicle_photos DROP CONSTRAINT vehicle_photos_slot_check;
ALTER TABLE vehicle_photos ADD CONSTRAINT vehicle_photos_slot_check
  CHECK (slot IN ('front','rear','left','right','interior_front','odometer'));
