// Importé avant test/support/env : base et URL publique propres aux tests sur appareil.
process.env.TEST_DATABASE_URL ??= 'postgresql://wayicar:wayicar@localhost:5433/wayicar_device';
process.env.DEVICE_PUBLIC_BASE_URL ??= 'http://10.0.2.2:3000';
