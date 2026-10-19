export function maskPhone(e164: string): string {
  const match = /^(\+\d{3})(\d{2})(\d+)(\d{2})(\d{2})$/.exec(e164);
  if (!match) return `${e164.slice(0, 4)} ** ** ${e164.slice(-4)}`;
  const [, country, prefix, , before, last] = match;
  return `${country} ${prefix} ** ** ${before} ${last}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local.charAt(0)}***@${domain}`;
}

const IPV4_MAPPED_PREFIX = /^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i;

export function maskIp(ip: string | null): string | null {
  if (!ip) return null;
  ip = ip.replace(IPV4_MAPPED_PREFIX, '');
  if (ip.includes(':')) return `${ip.split(':').slice(0, 2).join(':')}:*`;
  return `${ip.split('.').slice(0, 2).join('.')}.*.*`;
}
