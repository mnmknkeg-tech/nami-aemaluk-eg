import { TemplateRegistry } from './TemplateRegistry';
import {
  auditSectionTemplateComponentContracts,
  inspectSectionTemplateComponentUsage,
} from './componentContractAudit';

export * from './componentContractAudit';
export * from './templateTypes';
export * from './validationTypes';
export {
  TemplateRegistry,
  validateTemplateEntries,
  validateTemplateEntry,
} from './TemplateRegistry';

// ── Lazy template catalog ─────────────────────────────────────────────────────
// The legacy template trees (data/templates ≈17.7k lines) used to be pulled in
// eagerly here, dragging them into every chunk that imported the registry.
// They now load once, on first ensureTemplatesLoaded(), behind a dynamic
// import. UI surfaces gate on it (BuilderProvider, FullWebsiteTemplatePreview,
// the themes gallery page); the sync accessors below throw a clear error if
// called before the load completes.
type CanonicalModule = typeof import('./canonicalTemplates');

let _canonical: CanonicalModule | null = null;
let _registry: TemplateRegistry | null = null;
let _loading: Promise<void> | null = null;

export function ensureTemplatesLoaded(): Promise<void> {
  if (_registry) return Promise.resolve();
  if (!_loading) {
    _loading = import('./canonicalTemplates').then((m) => {
      _registry = new TemplateRegistry(m.canonicalTemplates, m.legacyFullWebsiteIds);
      _canonical = m;
    });
  }
  return _loading;
}

/**
 * True once the lazy catalog chunk finished loading and the sync accessors
 * below are safe to call. UI that renders outside the BuilderProvider's
 * templatesReady gate should check this before touching the accessors.
 */
export function isTemplateCatalogReady(): boolean {
  return Boolean(_canonical && _registry);
}

/**
 * Test-only synchronous bootstrap. Several suites build fixtures at module
 * scope through the sync accessors above, and module evaluation happens
 * before any async boundary can run — jest setupFiles (jest.setup.js) call
 * this so those fixtures keep working against the lazily-split catalog.
 */
export function bootstrapTemplatesSync(m: CanonicalModule): void {
  _registry = new TemplateRegistry(m.canonicalTemplates, m.legacyFullWebsiteIds);
  _canonical = m;
  _loading = Promise.resolve();
}

function requireCanonical(): CanonicalModule {
  if (!_canonical || !_registry) {
    throw new Error(
      'لم يُحمَّل سجل القوالب بعد — استدعِ ensureTemplatesLoaded() وانتظر اكتمالها قبل قراءة القوالب.'
    );
  }
  return _canonical;
}

export function getTemplateRegistry(): TemplateRegistry {
  requireCanonical();
  return _registry!;
}

export function getLegacyFullWebsiteIds(): Record<string, string> {
  return requireCanonical().legacyFullWebsiteIds;
}

export const getFullWebsiteTemplates = () => {
  requireCanonical();
  return _registry!.getFullWebsites();
};

export const getFullWebsiteTemplateMetadata = () => {
  requireCanonical();
  return _registry!.getFullWebsites().map((entry) => entry.metadata);
};

export const resolveFullWebsiteTemplateId = (id: string) => {
  requireCanonical();
  return _registry!.getCanonicalId(id);
};

export const loadFullWebsiteTemplate = (id: string, variant = 0) => {
  requireCanonical();
  // A variant request re-derives the Design DNA for generated templates; any
  // template without a generator meta falls back to the canonical entry.
  if (variant > 0) {
    const variantEntry = requireCanonical().loadGeneratedWebsiteVariant(id, variant);
    if (variantEntry) return variantEntry;
  }
  return _registry!.load(id, 'full-website');
};

export const loadSectionTemplate = (id: string) => {
  requireCanonical();
  return _registry!.load(id, 'section-template');
};

export const loadThemePreset = (id: string) => {
  requireCanonical();
  return _registry!.load(id, 'theme-preset');
};

export const getSectionTemplateRecords = () => {
  requireCanonical();
  return _registry!.getSectionTemplates();
};

export const getThemePresetRecords = () => {
  requireCanonical();
  return _registry!.getThemePresets();
};

export function getTemplateRegistryAudit() {
  const canonical = requireCanonical();
  return {
    ...canonical.templateSourceAudit,
    registryCounts: {
      fullWebsite: _registry!.getFullWebsites().length,
      section: _registry!.getSectionTemplates().length,
      theme: _registry!.getThemePresets().length,
    },
    sectionComponentContracts: {
      issues: auditSectionTemplateComponentContracts(
        _registry!.getSectionTemplates().map((entry) => entry.template)
      ),
      usage: inspectSectionTemplateComponentUsage(
        _registry!.getSectionTemplates().map((entry) => entry.template)
      ),
    },
    idsByCategory: {
      fullWebsite: _registry!.getFullWebsites().map((entry) => entry.id),
      section: _registry!.getSectionTemplates().map((entry) => entry.id),
      theme: _registry!.getThemePresets().map((entry) => entry.id),
    },
  };
}
