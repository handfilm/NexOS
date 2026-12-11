import { CockpitCollection, CockpitProduct, CollectionRule } from './types';

export function evaluateRuleAgainstProduct(rule: CollectionRule, product: CockpitProduct): boolean {
  const target = rule.value.trim().toLowerCase();

  let fieldVal: string | number = '';
  if (rule.field === 'tag') {
    const tagsLower = product.tags.map((t) => t.toLowerCase());
    if (rule.operator === 'equals') return tagsLower.includes(target);
    if (rule.operator === 'not_equals') return !tagsLower.includes(target);
    if (rule.operator === 'contains') return tagsLower.some((t) => t.includes(target));
    return false;
  }

  switch (rule.field) {
    case 'category':
      fieldVal = product.category.toLowerCase();
      break;
    case 'vendor':
      fieldVal = product.vendor.toLowerCase();
      break;
    case 'wing':
      fieldVal = product.wing.toLowerCase();
      break;
    case 'hardwareGrade':
      fieldVal = product.metafields.hardwareGrade.toLowerCase();
      break;
    case 'status':
      fieldVal = product.status.toLowerCase();
      break;
    case 'priceBdt':
      fieldVal = product.priceBdt;
      break;
  }

  if (typeof fieldVal === 'number') {
    const numTarget = Number(rule.value);
    if (!Number.isFinite(numTarget)) return false;
    if (rule.operator === 'gt') return fieldVal > numTarget;
    if (rule.operator === 'lt') return fieldVal < numTarget;
    if (rule.operator === 'equals') return fieldVal === numTarget;
    if (rule.operator === 'not_equals') return fieldVal !== numTarget;
    return false;
  }

  if (rule.operator === 'equals') return fieldVal === target;
  if (rule.operator === 'not_equals') return fieldVal !== target;
  if (rule.operator === 'contains') return fieldVal.includes(target);
  return false;
}

export function doesProductBelongToCollection(
  collection: CockpitCollection,
  product: CockpitProduct
): boolean {
  if (collection.mode === 'Manual') {
    return (
      collection.manualProductIds.includes(product.id) ||
      product.collectionIds.includes(collection.id)
    );
  }
  if (collection.rules.length === 0) return false;
  if (collection.ruleCombinator === 'AND') {
    return collection.rules.every((r) => evaluateRuleAgainstProduct(r, product));
  }
  return collection.rules.some((r) => evaluateRuleAgainstProduct(r, product));
}
