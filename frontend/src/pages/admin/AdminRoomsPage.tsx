import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Modal } from '@/components/ui/Primitives'
import { useToast } from '@/hooks/ToastContext'
import { api, ApiError } from '@/services/api'
import type { Room, RoomType } from '@/types'
import { formatINR } from '@/utils/format'

const ROOM_TYPES: RoomType[] = [
  'COURTYARD_ROOM',
  'HERITAGE_DELUXE',
  'ROYAL_SUITE',
  'LAKEVIEW_SUITE',
  'MAHARAJA_SUITE',
]

export function AdminRoomsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)
  const [form, setForm] = useState({
    hotel_id: 0,
    room_number: '',
    room_name: '',
    room_type: 'HERITAGE_DELUXE' as RoomType,
    capacity: 2,
    price_per_night: 9500,
    description: '',
    image_url: '/images/room-courtyard.jpg',
    amenities: 'King Bed, Breakfast, Wi-Fi',
  })

  const { data: hotels = [] } = useQuery({ queryKey: ['admin-hotels'], queryFn: api.adminHotels })
  const { data: rooms = [] } = useQuery({ queryKey: ['admin-rooms'], queryFn: () => api.adminRooms() })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })
    void queryClient.invalidateQueries({ queryKey: ['rooms'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amenitiesList = form.amenities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (editing) {
        return api.adminUpdateRoom(editing.id, {
          room_name: form.room_name,
          room_type: form.room_type,
          capacity: Number(form.capacity),
          price_per_night: Number(form.price_per_night),
          description: form.description,
          image_url: form.image_url,
          amenities: amenitiesList,
        })
      }
      return api.adminCreateRoom({
        hotel_id: Number(form.hotel_id),
        room_number: form.room_number,
        room_name: form.room_name,
        room_type: form.room_type,
        capacity: Number(form.capacity),
        price_per_night: Number(form.price_per_night),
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
    mutationFn: (room: Room) => api.adminUpdateRoom(room.id, { is_active: !room.is_active }),
    onSuccess: () => {
      toast.showSuccess(t('admin.savedSuccess'))
      invalidate()
    },
    onError: (err) => toast.showError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const openCreate = () => {
    setEditing(null)
    setForm({
      hotel_id: hotels[0]?.id ?? 0,
      room_number: '',
      room_name: '',
      room_type: 'HERITAGE_DELUXE',
      capacity: 2,
      price_per_night: 9500,
      description: 'Restored heritage suite featuring carved wood accents and warm ivory stone.',
      image_url: '/images/room-courtyard.jpg',
      amenities: 'King Bed, Breakfast, Wi-Fi',
    })
    setModalOpen(true)
  }

  const openEdit = (room: Room) => {
    setEditing(room)
    setForm({
      hotel_id: room.hotel_id,
      room_number: room.room_number,
      room_name: room.room_name,
      room_type: room.room_type,
      capacity: room.capacity,
      price_per_night: Number(room.price_per_night),
      description: room.description,
      image_url: room.image_url,
      amenities: room.amenities.join(', '),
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
          {t('admin.navRooms')}
        </h2>
        <Button onClick={openCreate} disabled={hotels.length === 0}>
          <Plus className="h-4 w-4" />
          {t('admin.addRoom')}
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ivory-border bg-ivory text-xs uppercase tracking-[0.06em] text-charcoal-muted">
              <tr>
                <th className="px-4 py-3">{t('admin.room')}</th>
                <th className="px-4 py-3">{t('admin.property')}</th>
                <th className="px-4 py-3">{t('admin.roomType')}</th>
                <th className="px-4 py-3">{t('admin.capacity')}</th>
                <th className="px-4 py-3">{t('admin.pricePerNight')}</th>
                <th className="px-4 py-3">{t('dashboard.status')}</th>
                <th className="px-4 py-3">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-border">
              {rooms.map((room) => (
                <tr key={room.id} className="hover:bg-ivory/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-emerald-heritage">{room.room_name}</div>
                    <div className="text-xs text-charcoal-muted">#{room.room_number}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {room.hotel.name} · {room.hotel.city}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">{t(`roomType.${room.room_type}`)}</Badge>
                  </td>
                  <td className="px-4 py-3">{room.capacity}</td>
                  <td className="px-4 py-3 font-medium">
                    {formatINR(room.price_per_night, i18n.language)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={room.is_active ? 'emerald' : 'danger'}>
                      {room.is_active ? t('admin.active') : t('admin.inactive')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEdit(room)}>
                        <Pencil className="h-3.5 w-3.5" />
                        {t('common.edit')}
                      </Button>
                      <Button
                        variant={room.is_active ? 'ghost' : 'secondary'}
                        size="sm"
                        onClick={() => toggleActive.mutate(room)}
                      >
                        {room.is_active ? t('admin.deactivate') : t('admin.activate')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? t('admin.editRoom') : t('admin.addRoom')}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="heritage-label">{t('admin.selectHotel')}</label>
                <select
                  value={form.hotel_id}
                  onChange={(e) => setForm({ ...form, hotel_id: Number(e.target.value) })}
                  className="heritage-input"
                  required
                >
                  {hotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="heritage-label">{t('admin.roomNumber')}</label>
                <input
                  type="text"
                  value={form.room_number}
                  onChange={(e) => setForm({ ...form, room_number: e.target.value })}
                  className="heritage-input"
                  required
                />
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">{t('admin.roomName')}</label>
              <input
                type="text"
                value={form.room_name}
                onChange={(e) => setForm({ ...form, room_name: e.target.value })}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label className="heritage-label">{t('admin.roomType')}</label>
              <select
                value={form.room_type}
                onChange={(e) => setForm({ ...form, room_type: e.target.value as RoomType })}
                className="heritage-input"
              >
                {ROOM_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {t(`roomType.${rt}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">{t('admin.capacity')}</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="heritage-input"
                required
              />
            </div>
            <div>
              <label className="heritage-label">{t('admin.pricePerNight')}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.price_per_night}
                onChange={(e) => setForm({ ...form, price_per_night: Number(e.target.value) })}
                className="heritage-input"
                required
              />
            </div>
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
