import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionDetail } from '@/components/section-detail';
import { sectionOf } from '@/config/sections';

interface Props {
  params: Promise<{ section: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: sectionOf((await params).section)?.title };
}

export default async function DetailPage({ params }: Props) {
  const { section: slug, id } = await params;
  const section = sectionOf(slug);
  if (!section?.detail) notFound();
  return <SectionDetail section={section} id={decodeURIComponent(id)} />;
}
