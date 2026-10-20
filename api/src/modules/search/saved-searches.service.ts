import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { assertBelowLimit } from './domain/catalog-rules';
import { SavedSearch } from './entities/saved-search.entity';
import { withoutPaging } from './search-history.service';
import { SavedSearchDto } from './search.dto';
import { applySearchRule, savedSearchNotFound } from './search.errors';
import { SearchService } from './search.service';

const toView = (saved: SavedSearch) => ({
  id: saved.id,
  name: saved.name,
  criteria: saved.criteria,
  createdAt: saved.createdAt,
});

/** Filtres sauvegardés par l'utilisateur connecté, restaurés à la connexion suivante (MFC-04B). */
@Injectable()
export class SavedSearchesService {
  constructor(
    @InjectRepository(SavedSearch) private readonly saved: Repository<SavedSearch>,
    private readonly search: SearchService,
    private readonly settings: SettingsService,
  ) {}

  async create(userId: string, dto: SavedSearchDto) {
    this.search.criteria(dto.criteria);
    const count = await this.saved.countBy({ userId });
    applySearchRule(() =>
      assertBelowLimit(
        'SAVED_SEARCHES_LIMIT_REACHED',
        count,
        this.settings.get('search.maxSavedSearches'),
      ),
    );
    const created = await this.saved.save(
      this.saved.create({ userId, name: dto.name, criteria: withoutPaging(dto.criteria) }),
    );
    return toView(created);
  }

  async list(userId: string) {
    const rows = await this.saved.find({ where: { userId }, order: { createdAt: 'DESC' } });
    return rows.map(toView);
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.saved.delete({ id, userId });
    if (!result.affected) throw savedSearchNotFound();
  }
}
