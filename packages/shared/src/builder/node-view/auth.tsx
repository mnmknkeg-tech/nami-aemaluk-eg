'use client';

// // ---------------------------------------------------------------- auth / login / register
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: auth, auth_login, auth_register

import { AuthSectionView } from '../AuthSectionView';
import type { NodeViewScope } from './context';

export function renderAuth(s: NodeViewScope) {
  const { ctx, node } = s;

  return <AuthSectionView node={node} ctx={ctx} />;
}
