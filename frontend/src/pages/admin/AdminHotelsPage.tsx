import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Modal } from '@/components/ui/Primitives'
import { useToast } from '@/hooks/ToastContext'
import { api, ApiError } from '@/services/api'
import type { HotelSummary } from '@/types'

const EMPTY_FORM = {
  slug: '',
  name: '',
  city: '',
  state: '',
  address: '',
  description: '',
  image_url: '/images/hotel-udaipur.jpg',
  amenities: 'Wi-Fi, Fine Dining, Courtyard',
}

export function AdminHotelsPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<HotelSummary | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const { data: hotels = [] } = useQuery({ queryKey: ['admin-hotels'], queryFn: api.adminHotels })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-hotels'] })
    void queryClient.invalidateQueries({ queryKey: ['hotels'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amenitiesList = form.amenities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (editing) {
        return api.adminUpdateHotel(editing.id, {
          name: form.name,
          city: form.city,
          state: form.state,
          address: form.address,
          description: form.description,
          image_url: form.image_url,
          amenities: amenitiesList,
        })
      }
      return api.adminCreateHotel({
        slug: form.slug,
        name: form.name,
        city: form.city,
        state: form.state,
        address: form.address,
        description: form.description,
        image_url: form.image_url,
        amenities: amenitiesList,
      })
    },
    onSuccess: () => {
      toast.showSuccess(t('admin.savedSuccess'))
      setModalOpen(false)
      invalidate()
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const toggleActive = useMutation({
    mutationFn: (hotel: HotelSummary) =>
      api.adminUpdateHotel(hotel.id, { is_active: !hotel.is_active }),
    onSuccess: () => {
      toast.showSuccess(t('admin.savedSuccess'))
      invalidate()
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (hotel: HotelSummary) => {
    setEditing(hotel)
    setForm({
      slug: hotel.slug,
      name: hotel.name,
      city: hotel.city,
      state: hotel.state,
      address: hotel.address,
      description: hotel.description,
      image_url: hotel.image_url,
      amenities: hotel.amenities.join(', '),
    })
    setModalOpen(true)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    saveMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-3xl font-semibold text-emerald-heritage">
          {t('admin.navHotels')}
        </h2>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('admin.addHotel')}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {hotels.map((hotel) => (
          <Card key={hotel.id} className="flex flex-col overflow-hidden sm:flex-row">
            <img
              src={hotel.image_url}
              alt={hotel.name}
              className="h-40 w-full object-cover sm:h-auto sm:w-44"
            />
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-emerald-heritage">
                    {hotel.name}
                  </h3>
                  <p className="text-xs text-gold-antique">
                    {hotel.city}
                    {hotel.state ? `, ${hotel.state}` : ''}
                  </p>
                </div>
                <Badge tone={hotel.is_active ? 'emerald' : 'danger'}>
                  {hotel.is_active ? t('admin.active') : t('admin.inactive')}
                </Badge>
              </div>
              <p className="mt-2 flex-1 text-xs text-charcoal-muted line-clamp-2">{hotel.address}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(hotel)}>
                  <Pencil className="h-3.5 w-3.5" />
                  {t('common.edit')}
                </Button>
                <Button
                  variant={hotel.is_active ? 'ghost' : 'secondary'}
                  size="sm"
                  onClick={() => toggleActive.mutate(hotel)}
                >
                  {hotel.is_active ? t('admin.deactivate') : t('admin.activate')}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? t('admin.editHotel') : t('admin.addHotel')}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <div>
              <label className="heritage-label">{t('admin.hotelSlug')}</label>
              <input
                type="text"
                pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="heritage-input"
                required
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">{t('admin.hotelName')}</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label className="heritage-label">{t('admin.hotelCity')}</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="heritage-input"
                required
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">{t('admin.hotelState')}</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="heritage-input"
              />
            </div>
            <div>
              <label className="heritage-label">{t('admin.hotelImage')}</label>
              <input
                type="text"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                className="heritage-input"
                required
              />
            </div>
          </div>
          <div>
            <label className="heritage-label">{t('admin.hotelAddress')}</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="heritage-input"
              required
            />
          </div>
          <div>
            <label className="heritage-label">{t('admin.hotelDescription')}</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="heritage-input"
              required
            />
          </div>
          <div>
            <label className="heritage-label">{t('admin.amenitiesCsv')}</label>
            <input
              type="text"
              value={form.amenities}
              onChange={(e) => setForm({ ...form, amenities: e.target.value })}
              className="heritage-input"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('admin.cancel')}
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? t('admin.saving') : t('admin.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
