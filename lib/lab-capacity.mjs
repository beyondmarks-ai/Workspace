const families = {
  Basic: ['standardbasv2family', 2],
  Standard: ['standardbsv2family', 2],
  Performance: ['standarddsv3family', 4]
};

export function quotaSlots(usage, plan) {
  const [family, cores] = families[plan];
  const limits = [usage.cores, usage[family], usage.virtualmachines, usage.standardssddiskcount];
  if (!limits.every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  return Math.min(Math.floor(Math.min(limits[0], limits[1]) / cores), limits[2], limits[3]);
}
