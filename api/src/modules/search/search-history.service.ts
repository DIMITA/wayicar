import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { historyFingerprint } from './domain/catalog-rules';
import { SearchInput } from './domain/search-criteria';
import { SearchHistoryEntry } from './entities/search-history.entity';

/** Dernières recherches de l'utilisateur connecté (MFC-04A §3), plus récentes d'abord. */
@Injectable()
export class SearchHistoryService {
  constructor(
    @InjectRepository(SearchHistoryEntry)
    private readonly entries: Repository<SearchHistoryEntry>,
    private readonly settings: SettingsService,
  ) {}

  async record(userId: string, input: SearchInput): Promise<void> {
    const criteria = withoutPaging(input);
    const fingerprint = createHash('sha256').update(historyFingerprint(criteria)).digest('hex');
    await this.entries
      .createQueryBuilder()
      .insert()
      .values({ userId, fingerprint, criteria: () => ':criteria::jsonb', searchedAt: new Date() })
      .setParameter('criteria', JSON.stringify(criteria))
      .orUpdate(['criteria', 'searchedAt'], ['userId', 'fingerprint'])
      .execute();
    await this.entries.query(
      `DELETE FROM search_history WHERE "userId" = $1 AND id NOT IN (
         SELECT id FROM search_history WHERE "userId" = $1 ORDER BY "searchedAt" DESC LIMIT $2)`,
      [userId, this.settings.get('search.historySize')],
    );
  }

  async list(userId: string) {
    const entries = await this.entries.find({
      where: { userId },
      order: { searchedAt: 'DESC' },
      take: this.settings.get('search.historySize'),
    });
    return entries.map((entry) => ({
      id: entry.id,
      criteria: entry.criteria,
      searchedAt: entry.searchedAt,
    }));
  }

  async clear(userId: string): Promise<void> {
    await this.entries.delete({ userId });
  }
}

/** Critères sans pagination ni valeurs absentes, tels que l'app peut les rejouer. */
export function withoutPaging(input: SearchInput): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) => value !== undefined && key !== 'page' && key !== 'pageSize',
    ),
  );
}
