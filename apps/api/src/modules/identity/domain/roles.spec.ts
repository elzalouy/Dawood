import { PRODUCT_ROLES } from './roles';

describe('product roles', () => {
  it('keeps exactly the 7 required roles', () => {
    expect(PRODUCT_ROLES).toHaveLength(7);
    expect(PRODUCT_ROLES).toContain('CLIENT');
    expect(PRODUCT_ROLES).toContain('SUPER_ADMIN');
  });
});
