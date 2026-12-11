/** Floor a nonnegative amount multiplied by the configured decimal value. */
export function floorDecimalProduct(amount: bigint, multiplier: number): bigint {
  const [decimal, exponent = '0'] = multiplier.toString().split('e');
  const [whole, fraction = ''] = decimal!.split('.');
  const scale = fraction.length - Number(exponent);
  const product = amount * BigInt(whole + fraction);
  return scale >= 0 ? product / 10n ** BigInt(scale) : product * 10n ** BigInt(-scale);
}
