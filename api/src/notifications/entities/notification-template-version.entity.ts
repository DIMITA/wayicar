import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Version personnalisée d'un modèle (MFC-09 §6 « modèles versionnés »). La version 1 est celle
 * du code ; une seule version active par modèle, aucune : la version du code s'applique.
 */
@Entity('notification_template_versions')
@Index(['template', 'version'], { unique: true })
@Index('uq_notification_template_active', ['template'], { unique: true, where: '"active"' })
export class NotificationTemplateVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 60 })
  template: string;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'boolean', default: false })
  active: boolean;

  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'timestamptz' })
  createdAt: Date;
}
