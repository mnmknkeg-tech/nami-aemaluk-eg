'use client';

/**
 * بانرات الموقع — الترويج القديم كاملًا (tab: promotions).
 * Extracted verbatim from marketing/page.tsx (decomposition wave 2).
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Megaphone, X, Download, Plus, Edit, Trash2, Check, Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/auth';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import {
  InvControlsCard,
  InvTableCard,
  InvRow,
  InvRowAction,
  InvStatusPill,
  InvPagination,
  InvToolbar,
  InvToolButton,
  InvLoading,
  InvEmpty,
  InvBulkBar,
} from '@/components/inventory/InventoryShell';
import { fmt, d, type Promotion } from './types';

export function PromotionsView() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editPromotion, setEditPromotion] = useState<Promotion | null>(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    name: '',
    nameAr: '',
    type: 'banner' as Promotion['type'],
    status: 'active' as Promotion['status'],
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    priority: 1,
    targetAudience: 'all',
    description: '',
    imageUrl: '',
  };
  const [formData, setFormData] = useState(emptyForm);

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    try {
      const shopData = await apiRequest('/shops/me');
      const sid = shopData?.id;
      if (!sid) {
        setLoading(false);
        return;
      }
      const res = await apiRequest(`/promotions/shop/${sid}`).catch(() => []);
      const data = Array.isArray(res) ? res : res?.data || [];
      setPromotions(
        data.map((p: any) => ({
          id: String(p.id),
          name: p.name || '---',
          nameAr: p.nameAr || p.name_ar || '---',
          type: p.type || 'banner',
          status: p.status || 'active',
          startDate: p.startDate || p.start_date || '',
          endDate: p.endDate || p.end_date || '',
          priority: Number(p.priority || 1),
          targetAudience: p.targetAudience || p.target_audience || 'all',
          impressions: Number(p.impressions || 0),
          clicks: Number(p.clicks || 0),
          conversions: Number(p.conversions || 0),
          ctr: Number(p.ctr || 0),
          description: p.description || '',
          imageUrl: p.imageUrl || p.image_url || '',
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPromotions();
  }, [loadPromotions]);

  const filtered = useMemo(() => {
    let result = promotions.filter(
      (p) =>
        p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        p.nameAr.includes(debouncedSearch)
    );
    if (filterStatus !== 'all') result = result.filter((p) => p.status === filterStatus);
    if (filterType !== 'all') result = result.filter((p) => p.type === filterType);
    return result;
  }, [promotions, debouncedSearch, filterStatus, filterType]);

  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const totalPages = Math.ceil(filtered.length / itemsPerPage);

  const toggleSelectAll = () => {
    if (selectedIds.size === paginated.length && paginated.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(paginated.map((p) => p.id)));
  };
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`هل أنت متأكد من حذف ${selectedIds.size} ترويج؟`)) return;
    alert(`تم حذف ${selectedIds.size} ترويج`);
    setSelectedIds(new Set());
    loadPromotions();
  };

  const handleSave = async (isEdit: boolean) => {
    setSaving(true);
    try {
      const shopData = await apiRequest('/shops/me');
      const sid = shopData?.id;
      if (!sid) return;
      if (isEdit && editPromotion) {
        await apiRequest(`/promotions/${editPromotion.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData),
        });
        setEditModal(false);
        setEditPromotion(null);
      } else {
        await apiRequest('/promotions', {
          method: 'POST',
          body: JSON.stringify({ ...formData, shopId: sid }),
        });
        setAddModal(false);
      }
      setFormData(emptyForm);
      loadPromotions();
    } catch {
      alert('حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا الترويج؟')) return;
    try {
      await apiRequest(`/promotions/${id}`, { method: 'DELETE' });
      loadPromotions();
    } catch {
      alert('حدث خطأ أثناء الحذف');
    }
  };

  const openEdit = (p: Promotion) => {
    setEditPromotion(p);
    setFormData({
      name: p.name,
      nameAr: p.nameAr,
      type: p.type,
      status: p.status,
      startDate: p.startDate?.split('T')[0] || '',
      endDate: p.endDate?.split('T')[0] || '',
      priority: p.priority,
      targetAudience: p.targetAudience,
      description: p.description,
      imageUrl: p.imageUrl,
    });
    setEditModal(true);
  };

  const exportCSV = () => {
    const headers = [
      'Name',
      'Type',
      'Status',
      'Start',
      'End',
      'Priority',
      'Impressions',
      'Clicks',
      'Conversions',
      'CTR',
    ];
    const rows = filtered.map((p) => [
      p.name,
      p.type,
      p.status,
      p.startDate,
      p.endDate,
      p.priority,
      p.impressions,
      p.clicks,
      p.conversions,
      p.ctr,
    ]);
    const blob = new Blob([[headers, ...rows].map((r) => r.join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'promotions.csv';
    link.click();
  };

  const TYPE_CONFIG: Record<string, { label: string; cls: string }> = {
    banner: { label: 'بانر', cls: 'bg-blue-50 text-blue-600' },
    popup: { label: 'نافذة', cls: 'bg-purple-50 text-purple-600' },
    slider: { label: 'شريط', cls: 'bg-green-50 text-green-600' },
    sidebar: { label: 'جانبي', cls: 'bg-amber-50 text-amber-600' },
    custom: { label: 'مخصص', cls: 'bg-slate-100 text-slate-600' },
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 mt-4 pb-10">
      <InvToolbar
        hint={`${promotions.length} ترويج • ${promotions.filter((p) => p.status === 'active').length} نشط`}
      >
        <InvToolButton onClick={exportCSV}>
          <Download size={14} />
          تصدير CSV
        </InvToolButton>
        <InvToolButton
          primary
          onClick={() => {
            setFormData(emptyForm);
            setAddModal(true);
          }}
        >
          <Plus size={14} />
          ترويج جديد
        </InvToolButton>
      </InvToolbar>

      <div className="mt-3">
        <InvControlsCard
          tabs={[
            { id: 'all', label: 'الكل', count: promotions.length },
            {
              id: 'active',
              label: 'نشط',
              count: promotions.filter((p) => p.status === 'active').length,
            },
            {
              id: 'inactive',
              label: 'غير نشط',
              count: promotions.filter((p) => p.status === 'inactive').length,
            },
            {
              id: 'scheduled',
              label: 'مجدول',
              count: promotions.filter((p) => p.status === 'scheduled').length,
            },
          ]}
          activeTab={filterStatus}
          onTabChange={(id) => {
            setFilterStatus(id);
            setCurrentPage(1);
          }}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="دوّر باسم الترويج…"
          filters={
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setCurrentPage(1);
              }}
              className="h-10 px-3 rounded-full border border-slate-200 text-[12px] font-bold text-slate-600 bg-white focus:outline-none"
            >
              <option value="all">كل الأنواع</option>
              <option value="banner">بانر</option>
              <option value="popup">نافذة منبثقة</option>
              <option value="slider">شريط</option>
              <option value="sidebar">شريط جانبي</option>
              <option value="custom">مخصص</option>
            </select>
          }
        />
      </div>

      <div className="mt-4">
        {loading ? (
          <InvLoading />
        ) : filtered.length === 0 ? (
          <InvEmpty icon={Megaphone} title="لا توجد ترويجات" />
        ) : (
          <>
            {selectedIds.size > 0 && (
              <div className="mb-3">
                <InvBulkBar>
                  <span>{selectedIds.size} ترويج محدد</span>
                  <button
                    onClick={bulkDelete}
                    className="h-8 px-3 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <Trash2 size={13} />
                    حذف
                  </button>
                </InvBulkBar>
              </div>
            )}

            <InvTableCard
              minWidthClass="min-w-[860px]"
              headerExtra={
                <div className="col-span-1 flex items-center">
                  <button onClick={toggleSelectAll} className="p-1" title="تحديد الكل">
                    {selectedIds.size === paginated.length && paginated.length > 0 ? (
                      <Check size={16} className="text-[#00E5FF]" />
                    ) : (
                      <div className="w-4 h-4 border-2 border-slate-300 rounded" />
                    )}
                  </button>
                </div>
              }
              columns={[
                { label: 'الترويج', className: 'col-span-3' },
                { label: 'النوع', className: 'col-span-1' },
                { label: 'الفترة', className: 'col-span-2' },
                { label: 'الأداء', className: 'col-span-2' },
                { label: 'CTR', className: 'col-span-1' },
                { label: 'الحالة', className: 'col-span-1' },
                { label: 'إجراءات', className: 'col-span-1' },
              ]}
            >
              {paginated.map((p) => {
                const typeConfig = TYPE_CONFIG[p.type] || TYPE_CONFIG.custom;
                return (
                  <InvRow key={p.id} muted={p.status === 'inactive'}>
                    <div className="col-span-1 flex items-center">
                      <button onClick={() => toggleSelect(p.id)} className="p-1">
                        {selectedIds.has(p.id) ? (
                          <Check size={16} className="text-[#00E5FF]" />
                        ) : (
                          <div className="w-4 h-4 border-2 border-slate-300 rounded" />
                        )}
                      </button>
                    </div>
                    <div className="col-span-3 min-w-0 pr-2">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                        {p.name}
                      </div>
                      <div className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                        {p.nameAr} • أولوية {p.priority}
                      </div>
                    </div>
                    <div className="col-span-1">
                      <span
                        className={`h-8 px-3 inline-flex items-center rounded-full text-[11px] font-bold ${typeConfig.cls}`}
                      >
                        {typeConfig.label}
                      </span>
                    </div>
                    <div className="col-span-2 pr-4 text-slate-500 text-xs">
                      {d(p.startDate)} → {d(p.endDate)}
                    </div>
                    <div className="col-span-2 pr-4 text-xs">
                      <span className="font-bold text-slate-700">{fmt(p.impressions)} مشاهدة</span>
                      <span className="block text-[11px] text-slate-400 font-medium">
                        {fmt(p.clicks)} نقرة • {fmt(p.conversions)} تحويل
                      </span>
                    </div>
                    <div className="col-span-1 pr-3 font-bold text-slate-700 text-xs">
                      {p.ctr.toFixed(1)}%
                    </div>
                    <div className="col-span-1">
                      <InvStatusPill
                        tone={
                          p.status === 'active'
                            ? 'emerald'
                            : p.status === 'scheduled'
                              ? 'amber'
                              : 'slate'
                        }
                      >
                        {p.status === 'active'
                          ? 'نشط'
                          : p.status === 'scheduled'
                            ? 'مجدول'
                            : 'غير نشط'}
                      </InvStatusPill>
                    </div>
                    <div className="col-span-1 flex items-center justify-end gap-1.5">
                      <InvRowAction onClick={() => openEdit(p)} title="تعديل">
                        <Edit size={14} />
                      </InvRowAction>
                      <InvRowAction onClick={() => handleDelete(p.id)} title="حذف" danger>
                        <Trash2 size={14} />
                      </InvRowAction>
                    </div>
                  </InvRow>
                );
              })}
            </InvTableCard>

            <InvPagination
              page={currentPage}
              totalPages={totalPages}
              total={filtered.length}
              perPage={itemsPerPage}
              onPage={setCurrentPage}
              label="ترويج"
            />
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(addModal || editModal) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            setAddModal(false);
            setEditModal(false);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6 flex-row-reverse">
              <h2 className="text-xl font-black text-slate-900">
                {editModal ? 'تعديل الترويج' : 'ترويج جديد'}
              </h2>
              <button
                onClick={() => {
                  setAddModal(false);
                  setEditModal(false);
                }}
                className="p-2 hover:bg-slate-50 rounded-lg"
              >
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">
                    الاسم (إنجليزي)
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Promotion Name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">
                    الاسم (عربي)
                  </label>
                  <input
                    type="text"
                    value={formData.nameAr}
                    onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                    placeholder="اسم الترويج"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">النوع</label>
                  <select
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value as Promotion['type'] })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  >
                    <option value="banner">بانر</option>
                    <option value="popup">نافذة منبثقة</option>
                    <option value="slider">شريط</option>
                    <option value="sidebar">شريط جانبي</option>
                    <option value="custom">مخصص</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">الحالة</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as Promotion['status'] })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  >
                    <option value="active">نشط</option>
                    <option value="inactive">غير نشط</option>
                    <option value="scheduled">مجدول</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">الأولوية</label>
                  <input
                    type="number"
                    min={1}
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">تاريخ البدء</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700 mb-1 block">
                    تاريخ النهاية
                  </label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-bold text-slate-700 mb-1 block">
                  الجمهور المستهدف
                </label>
                <select
                  value={formData.targetAudience}
                  onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                >
                  <option value="all">الكل</option>
                  <option value="new">جدد</option>
                  <option value="returning">عائدين</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-bold text-slate-700 mb-1 block">رابط الصورة</label>
                <input
                  type="text"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  placeholder="https://…"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-right focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </div>
              <div>
                <label className="text-sm font-bold text-slate-700 mb-1 block">الوصف</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
              </div>
              <button
                onClick={() => handleSave(!!editModal)}
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                {editModal ? 'حفظ التعديلات' : 'إضافة الترويج'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════ الصفحة الرئيسية ═══════════════════════════
