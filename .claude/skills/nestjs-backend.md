---
name: nestjs-backend
domain: dev
level: critique
project: WayiCar
description: Construire l'API backend WayiCar avec NestJS — architecture modulaire, PostgreSQL ACID, auth JWT/OTP, WebSocket temps réel, BullMQ pour les jobs asynchrones, et sécurité production-ready.
---

# NestJS Backend — WayiCar

## Structure du projet

```
src/
├── main.ts                    # Bootstrap, Swagger, global pipes
├── app.module.ts              # Module racine
├── config/                    # ConfigModule, validation Joi
├── database/                  # TypeORM config, migrations
├── common/
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── decorators/            # @CurrentUser(), @Roles()
│   ├── filters/               # GlobalExceptionFilter
│   ├── interceptors/          # TransformInterceptor, LoggingInterceptor
│   └── pipes/                 # ValidationPipe config
├── modules/
│   ├── auth/                  # OTP, JWT, refresh tokens
│   ├── users/                 # Profil, préférences
│   ├── kyc/                   # Soumissions, statuts, webhooks Smile Identity
│   ├── vehicles/              # Listings, photos, calendrier
│   ├── search/                # Requêtes géospatiales, filtres
│   ├── bookings/              # Réservations, machine d'état
│   ├── payments/              # FedaPay, webhooks, virements
│   ├── checkin/               # Check-in/out, photos horodatées
│   ├── messaging/             # WebSocket, conversations
│   ├── reviews/               # Notes, modération
│   ├── disputes/              # Litiges, instruction, décisions
│   ├── notifications/         # FCM, WhatsApp, SMS
│   └── dashboard/             # Stats host, rapports PME
└── shared/
    ├── services/              # Cloudinary, SMS, Email
    └── utils/                 # Formatage FCFA, dates AOF
```

---

## Bootstrap — main.ts

```typescript
// src/main.ts

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Validation globale
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,           // Supprime les propriétés non décorées
    forbidNonWhitelisted: true,// Erreur si propriétés inconnues
    transform: true,           // Transforme les types automatiquement
    transformOptions: { enableImplicitConversion: true },
  }));

  // Exception filter global
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Interceptor de transformation des réponses
  app.useGlobalInterceptors(new TransformInterceptor());

  // Sécurité
  app.use(helmet());
  app.enableCors({ origin: process.env.ALLOWED_ORIGINS?.split(',') });

  // Rate limiting global
  app.use(rateLimit({ windowMs: 60_000, max: 100 }));

  // Swagger (dev only)
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('WayiCar API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(process.env.PORT ?? 3000);
}
```

---

## Auth — OTP + JWT

### Module Auth

```typescript
// src/modules/auth/auth.service.ts

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly redis: Redis,
    private readonly smsService: SmsService,
  ) {}

  async sendOtp(phone: string): Promise<void> {
    // Vérification rate limit : max 3 OTP par numéro par 5 minutes
    const key = `otp:attempts:${phone}`;
    const attempts = await this.redis.incr(key);
    if (attempts === 1) await this.redis.expire(key, 300); // 5 min TTL
    if (attempts > 3) throw new TooManyRequestsException('Trop de tentatives. Réessayez dans 5 minutes.');

    // Génération OTP 6 chiffres cryptographiquement sûr
    const otp = crypto.randomInt(100_000, 999_999).toString();
    const otpKey = `otp:${phone}`;

    // Stockage Redis avec TTL 10 min, hashé
    const hashedOtp = await bcrypt.hash(otp, 10);
    await this.redis.setex(otpKey, 600, hashedOtp);

    // Envoi SMS
    await this.smsService.send(phone, `Votre code WayiCar : ${otp}. Valable 10 minutes.`);
  }

  async verifyOtp(phone: string, otp: string): Promise<AuthTokens> {
    const otpKey = `otp:${phone}`;
    const hashedOtp = await this.redis.get(otpKey);

    if (!hashedOtp) throw new UnauthorizedException('Code expiré ou invalide.');
    const isValid = await bcrypt.compare(otp, hashedOtp);
    if (!isValid) throw new UnauthorizedException('Code incorrect.');

    // Invalider l'OTP après utilisation
    await this.redis.del(otpKey);
    await this.redis.del(`otp:attempts:${phone}`);

    // Créer ou récupérer l'utilisateur
    const user = await this.usersService.findOrCreateByPhone(phone);

    return this.generateTokens(user);
  }

  private async generateTokens(user: User): Promise<AuthTokens> {
    const payload = { sub: user.id, phone: user.phone, role: user.role };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '30d' });

    // Persister le refresh token (permet l'invalidation)
    await this.usersService.saveRefreshToken(user.id, refreshToken);

    return { accessToken, refreshToken };
  }
}
```

### Guard JWT

```typescript
// src/common/guards/jwt-auth.guard.ts

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    // Vérifier si la route est marquée @Public()
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    return super.canActivate(context);
  }
}

// Décorateur pour les routes publiques
export const Public = () => SetMetadata('isPublic', true);

// Décorateur pour récupérer l'utilisateur courant
export const CurrentUser = createParamDecorator(
  (data: keyof User | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as User;
    return data ? user?.[data] : user;
  },
);
```

---

## PostgreSQL — Modélisation

### Entités principales

```typescript
// src/modules/vehicles/entities/vehicle.entity.ts

@Entity('vehicles')
export class Vehicle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { eager: false })
  @JoinColumn({ name: 'host_id' })
  host: User;

  @Column()
  hostId: string;

  @Column()
  brand: string;

  @Column()
  model: string;

  @Column()
  year: number;

  @Column()
  licensePlate: string;

  @Column({ type: 'enum', enum: FuelType })
  fuelType: FuelType;

  @Column({ type: 'enum', enum: GearboxType })
  gearbox: GearboxType;

  @Column()
  seats: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  pricePerDay: number;

  @Column({ type: 'int' })
  includedKmPerDay: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  extraKmRate: number;

  @Column({ type: 'json', nullable: true })
  equipment: VehicleEquipment;

  @Column({ type: 'boolean', default: false })
  driverAvailable: boolean;

  @Column({ type: 'decimal', nullable: true })
  driverDayRate: number;

  // Géolocalisation (PostGIS)
  @Column({ type: 'geometry', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  location: Point;

  @Column({ nullable: true })
  locationLabel: string; // Quartier/adresse affichée

  @Column({ type: 'enum', enum: VehicleStatus, default: VehicleStatus.DRAFT })
  status: VehicleStatus;

  @Column({ type: 'boolean', default: false })
  verifiedByAgent: boolean;

  @OneToMany(() => VehiclePhoto, (p) => p.vehicle, { cascade: true })
  photos: VehiclePhoto[];

  @OneToMany(() => Booking, (b) => b.vehicle)
  bookings: Booking[];

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  averageRating: number;

  @Column({ default: 0 })
  reviewCount: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

### Disponibilité — prévention des doubles réservations

```typescript
// src/modules/bookings/bookings.service.ts

async checkAvailability(vehicleId: string, startDate: Date, endDate: Date): Promise<boolean> {
  // SELECT FOR UPDATE — lock pessimiste pour éviter les race conditions
  const conflicting = await this.dataSource
    .createQueryBuilder(Booking, 'b')
    .where('b.vehicleId = :vehicleId', { vehicleId })
    .andWhere('b.status IN (:...activeStatuses)', {
      activeStatuses: [BookingStatus.CONFIRMED, BookingStatus.PENDING_HOST],
    })
    .andWhere(
      '(b.startDate, b.endDate) OVERLAPS (:startDate::timestamp, :endDate::timestamp)',
      { startDate, endDate },
    )
    .setLock('pessimistic_write') // SELECT FOR UPDATE
    .getCount();

  return conflicting === 0;
}

async createBooking(dto: CreateBookingDto, guestId: string): Promise<Booking> {
  return this.dataSource.transaction(async (manager) => {
    // Vérification atomique dans la transaction
    const isAvailable = await this.checkAvailabilityInTransaction(
      manager, dto.vehicleId, dto.startDate, dto.endDate
    );

    if (!isAvailable) {
      throw new ConflictException('Ce véhicule n\'est plus disponible pour ces dates.');
    }

    const booking = manager.create(Booking, {
      vehicleId: dto.vehicleId,
      guestId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      totalAmount: dto.totalAmount,
      depositAmount: dto.depositAmount,
      status: BookingStatus.PENDING_PAYMENT,
    });

    return manager.save(booking);
  });
}
```

---

## WebSocket — Messagerie temps réel

```typescript
// src/modules/messaging/messaging.gateway.ts

@WebSocketGateway({
  namespace: '/messages',
  cors: { origin: process.env.ALLOWED_ORIGINS?.split(',') },
})
export class MessagingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly messagingService: MessagingService,
  ) {}

  async handleConnection(client: Socket) {
    // Authentification au moment du handshake
    const token = client.handshake.auth?.token;
    if (!token) {
      client.disconnect();
      return;
    }

    try {
      const payload = this.jwtService.verify(token);
      client.data.userId = payload.sub;
    } catch {
      client.disconnect();
      return;
    }
  }

  handleDisconnect(client: Socket) {
    // Nettoyage — rien de particulier pour l'instant
  }

  @SubscribeMessage('join:booking')
  async handleJoinBooking(client: Socket, bookingId: string) {
    // Vérifier que l'utilisateur est partie prenante de cette réservation
    const isAuthorized = await this.messagingService.isParticipant(
      client.data.userId, bookingId
    );

    if (!isAuthorized) {
      client.emit('error', { message: 'Non autorisé' });
      return;
    }

    client.join(`booking:${bookingId}`);
    client.emit('joined', { bookingId });
  }

  @SubscribeMessage('message:send')
  async handleMessage(client: Socket, payload: SendMessageDto) {
    const message = await this.messagingService.saveMessage({
      senderId: client.data.userId,
      bookingId: payload.bookingId,
      content: payload.content,
      type: payload.type ?? 'text',
    });

    // Émettre à tous les participants de la réservation
    this.server.to(`booking:${payload.bookingId}`).emit('message:new', message);

    // Notifier via WhatsApp si l'autre partie n'est pas connectée
    await this.messagingService.sendWhatsAppNotificationIfOffline(message);
  }
}
```

---

## BullMQ — Jobs asynchrones critiques

```typescript
// src/modules/bookings/processors/booking.processor.ts

@Processor('bookings')
export class BookingProcessor {
  constructor(
    private readonly bookingsService: BookingsService,
    private readonly paymentsService: PaymentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // Annulation automatique si le propriétaire ne répond pas dans les 4h
  @Process('host-response-timeout')
  async handleHostTimeout(job: Job<{ bookingId: string }>) {
    const { bookingId } = job.data;
    const booking = await this.bookingsService.findById(bookingId);

    if (booking.status !== BookingStatus.PENDING_HOST) {
      return; // Déjà traité — idempotence
    }

    // Rembourser le locataire
    const payment = await this.paymentsService.findByBookingId(bookingId);
    await this.paymentsService.refund(payment.transactionId);

    // Annuler la réservation
    await this.bookingsService.cancel(bookingId, 'host_no_response');

    // Notifier le locataire
    await this.notificationsService.sendBookingCancelled(booking.guestId, 'host_no_response');

    // Avertissement au propriétaire
    await this.notificationsService.sendHostWarning(booking.hostId, bookingId);
  }

  // Déclenchement du virement J+1 après check-out confirmé
  @Process('trigger-host-payout')
  @OnQueueFailed()
  async handlePayout(job: Job<{ bookingId: string }>) {
    const { bookingId } = job.data;

    try {
      await this.paymentsService.triggerPayout(bookingId);
    } catch (error) {
      // Log détaillé — ne pas perdre silencieusement un virement
      this.logger.error(`Payout failed for booking ${bookingId}`, error.stack);
      throw error; // BullMQ retry automatique
    }
  }
}

// Ajout du job lors de la confirmation réservation
async confirmBooking(bookingId: string) {
  await this.bookingRepo.update(bookingId, { status: BookingStatus.CONFIRMED });

  // Job d'annulation auto si le propriétaire ne répond pas
  // (annulé si confirmation arrive avant)
  await this.bullQueue.add('host-response-timeout', { bookingId }, {
    delay: 4 * 60 * 60 * 1000, // 4h
    jobId: `timeout:${bookingId}`, // jobId pour pouvoir l'annuler
  });
}
```

---

## Sécurité

### Validation des uploads

```typescript
// src/shared/services/upload.service.ts

// Extensions autorisées
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

@Injectable()
export class UploadService {
  async validateAndUpload(file: Express.Multer.File, folder: string): Promise<string> {
    // Vérification du MIME type réel (magic bytes — pas juste l'extension)
    const fileType = await fromBuffer(file.buffer);
    if (!fileType || !ALLOWED_MIME_TYPES.includes(fileType.mime)) {
      throw new BadRequestException('Format de fichier non autorisé.');
    }

    // Vérification de la taille
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('Fichier trop volumineux (max 5MB).');
    }

    // Upload vers Cloudinary (bucket privé pour les documents KYC)
    return this.cloudinaryService.upload(file.buffer, folder);
  }
}
```

---

## Logging structuré

```typescript
// src/common/interceptors/logging.interceptor.ts

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, user } = request;
    const requestId = randomUUID();
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Date.now() - startTime;
          this.logger.log(JSON.stringify({
            requestId,
            method, url,
            userId: user?.id,
            duration: `${duration}ms`,
            status: 'success',
          }));
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          this.logger.error(JSON.stringify({
            requestId,
            method, url,
            userId: user?.id,
            duration: `${duration}ms`,
            status: 'error',
            error: error.message,
          }));
        },
      }),
    );
  }
}
```

---

## Checklist sécurité production

```
API :
- [ ] Helmet configuré (CSP, HSTS, X-Frame-Options)
- [ ] Rate limiting sur tous les endpoints sensibles
- [ ] Validation whitelist sur tous les DTOs (class-validator)
- [ ] Aucune stack trace exposée en production (GlobalExceptionFilter)
- [ ] Aucune clé API dans les logs

Base de données :
- [ ] Requêtes paramétrées uniquement (TypeORM — pas de raw SQL avec variables)
- [ ] SELECT FOR UPDATE sur les créneaux de disponibilité
- [ ] Indexes créés sur les colonnes de recherche fréquente

Auth :
- [ ] JWT secret aléatoire 256 bits (pas 'secret' ou 'password')
- [ ] Refresh tokens stockés hashés en base
- [ ] Rate limit sur /auth/otp : 3 requêtes / 5 min / numéro

Uploads :
- [ ] Vérification magic bytes (pas juste l'extension)
- [ ] Taille max 5MB appliquée avant upload Cloudinary
- [ ] Documents KYC dans un bucket Cloudinary privé (signed URLs)
```
