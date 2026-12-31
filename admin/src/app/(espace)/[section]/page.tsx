import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionList } from '@/components/section-list';
import { sectionOf } from '@/config/sections';

interface Props {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: sectionOf((await params).section)?.title };
}

export default async function SectionPage({ params }: Props) {
  const section = sectionOf((await params).section);
  if (!section) notFound();
  return <SectionList section={section} />;
}
