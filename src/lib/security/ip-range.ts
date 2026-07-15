import net from "net";

const ipv4BlockedRanges: Array<[number, number]> = [
  [0x00000000, 0xff000000],
  [0x0a000000, 0xff000000],
  [0x64400000, 0xffc00000],
  [0x7f000000, 0xff000000],
  [0xa9fe0000, 0xffff0000],
  [0xac100000, 0xfff00000],
  [0xc0000000, 0xffffff00],
  [0xc0000200, 0xffffff00],
  [0xc0a80000, 0xffff0000],
  [0xc6120000, 0xfffe0000],
  [0xc6336400, 0xffffff00],
  [0xcb007100, 0xffffff00],
  [0xe0000000, 0xf0000000],
  [0xf0000000, 0xf0000000],
  [0xffffffff, 0xffffffff],
];

function parseIpv4(address: string) {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const next = Number(part);
    if (!Number.isInteger(next) || next < 0 || next > 255) return null;
    value = (value << 8) + next;
  }
  return value >>> 0;
}

function expandIpv6(address: string) {
  const clean = address.toLowerCase().replace(/^\[/, "").replace(/\]$/, "").split("%")[0];
  if (!clean || clean === "::") return Array(8).fill(0);

  const ipv4Tail = clean.match(/(.+:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  const normalized = ipv4Tail
    ? `${ipv4Tail[1]}${((parseIpv4(ipv4Tail[2]) ?? 0) >>> 16).toString(16)}:${((parseIpv4(ipv4Tail[2]) ?? 0) & 0xffff).toString(16)}`
    : clean;

  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  const parts = [...left, ...Array(missing).fill("0"), ...right];
  if (parts.length !== 8) return null;

  return parts.map((part) => {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return Number.NaN;
    return Number.parseInt(part, 16);
  });
}

function ipv6ToBigInt(address: string) {
  const parts = expandIpv6(address);
  if (!parts || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 0xffff)) return null;
  return parts.reduce((value, part) => (value << BigInt(16)) + BigInt(part), BigInt(0));
}

function ipv6InRange(address: bigint, base: bigint, prefix: number) {
  const shift = BigInt(128 - prefix);
  return (address >> shift) === (base >> shift);
}

function ipv4FromMappedIpv6(address: bigint) {
  const mappedPrefix = BigInt("0xffff") << BigInt(32);
  if ((address >> BigInt(32)) === BigInt("0xffff")) return Number(address & BigInt("0xffffffff")) >>> 0;
  if ((address >> BigInt(32)) === mappedPrefix >> BigInt(32)) return Number(address & BigInt("0xffffffff")) >>> 0;
  return null;
}

export function isBlockedIpv4(address: string) {
  const value = parseIpv4(address);
  if (value === null) return false;
  return ipv4BlockedRanges.some(([base, mask]) => (value & mask) === (base & mask));
}

export function isBlockedIpv6(address: string) {
  const value = ipv6ToBigInt(address);
  if (value === null) return false;

  const mapped = ipv4FromMappedIpv6(value);
  if (mapped !== null) {
    return ipv4BlockedRanges.some(([base, mask]) => (mapped & mask) === (base & mask));
  }

  const ranges: Array<[string, number]> = [
    ["::", 128],
    ["::1", 128],
    ["fc00::", 7],
    ["fe80::", 10],
    ["ff00::", 8],
  ];
  return ranges.some(([base, prefix]) => {
    const parsed = ipv6ToBigInt(base);
    return parsed !== null && ipv6InRange(value, parsed, prefix);
  });
}

export function isBlockedIpAddress(address: string) {
  const version = net.isIP(address.replace(/^\[/, "").replace(/\]$/, ""));
  if (version === 4) return isBlockedIpv4(address);
  if (version === 6) return isBlockedIpv6(address);
  return false;
}
