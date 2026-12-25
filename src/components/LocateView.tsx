import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Crosshair,
  ExternalLink,
  Laptop,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type { DeviceStatus, DeviceType, FamilyMember, ManagedDevice, OwnerProfile } from '../types';
import { formatTimeShort, generateId } from '../utils/crypto';

interface LocateViewProps {
  ownerProfile: OwnerProfile;
  devices: ManagedDevice[];
  familyMembers: FamilyMember[];
  selectedDeviceId: string | null;
  onSelectDevice: (id: string) => void;
  onUpdateDevice: (device: ManagedDevice) => void;
  onAddDevice: (device: ManagedDevice) => void;
  onDeleteDevice: (id: string) => void;
}

function DeviceIcon({ type, className = 'w-4 h-4' }: { type: DeviceType; className?: string }) {
  switch (type) {
    case 'mobile':
      return <Smartphone className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'tablet':
      return <Tablet className={className} />;
    case 'tv':
      return <Tv className={className} />;
  }
}

export function LocateView({
  ownerProfile,
  devices,
  familyMembers,
  selectedDeviceId,
  onSelectDevice,
  onUpdateDevice,
  onAddDevice,
  onDeleteDevice,
}: LocateViewProps) {
  const activeDevice = devices.find((d) => d.id === selectedDeviceId) ?? devices[0] ?? null;

  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoSuccess, setGeoSuccess] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<DeviceType>('mobile');
  const [newOwnerId, setNewOwnerId] = useState('owner');
  const [manualLabel, setManualLabel] = useState('');
  const [tilesErrored, setTilesErrored] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const pinnedDevices = devices.filter((d) => d.latitude !== null && d.longitude !== null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      activeDevice?.latitude != null && activeDevice?.longitude != null
        ? [activeDevice.latitude, activeDevice.longitude]
        : pinnedDevices[0]
        ? [pinnedDevices[0].latitude!, pinnedDevices[0].longitude!]
        : [28.6139, 77.209];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: pinnedDevices.length > 0 ? 15 : 5,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    let tileErrors = 0;
    tileLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 4) setTilesErrored(true);
    });

    tileLayer.addTo(map);
    const layerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    for (const dev of devices) {
      if (dev.latitude === null || dev.longitude === null) continue;

      const isActive = activeDevice?.id === dev.id;
      const color = dev.status === 'lost' ? '#b91c1c' : '#1d4ed8';

      const markerIcon = L.divIcon({
        className: 'saathi-map-marker',
        html: `<div style="width:${isActive ? 22 : 16}px;height:${
          isActive ? 22 : 16
        }px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);"></div>`,
        iconSize: [isActive ? 22 : 16, isActive ? 22 : 16],
        iconAnchor: [isActive ? 11 : 8, isActive ? 11 : 8],
      });

      L.marker([dev.latitude, dev.longitude], { icon: markerIcon })
        .bindPopup(
          `<strong>${escapeHtml(dev.name)}</strong><br/>${escapeHtml(
            dev.lastLocationLabel,
          )}<br/><span style="font-size:11px;color:#475569;">${escapeHtml(
            formatTimeShort(dev.lastSeenAt),
          )}</span>`,
        )
        .addTo(layerGroup);

      if (isActive && typeof dev.accuracy === 'number' && dev.accuracy > 0) {
        L.circle([dev.latitude, dev.longitude], {
          radius: Math.min(dev.accuracy, 2000),
          color,
          fillColor: color,
          fillOpacity: 0.12,
          weight: 1.5,
        }).addTo(layerGroup);
      }
    }

    if (activeDevice && activeDevice.latitude !== null && activeDevice.longitude !== null) {
      map.setView([activeDevice.latitude, activeDevice.longitude], 15, { animate: true });
    }
  }, [devices, activeDevice]);

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function captureLiveGps(targetDevice: ManagedDevice) {
    setGeoError(null);
    setGeoSuccess(null);

    if (!navigator.geolocation) {
      setGeoError('Live GPS geolocation is not supported in this browser.');
      return;
    }

    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        let label = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

        try {
          const revRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
              latitude,
            )}&lon=${encodeURIComponent(longitude)}`,
            { headers: { Accept: 'application/json' } },
          );
          if (revRes.ok) {
            const revData = (await revRes.json()) as { display_name?: string };
            if (revData.display_name) {
              const parts = revData.display_name.split(',').slice(0, 4).join(',').trim();
              if (parts) label = parts;
            }
          }
        } catch {
          // Reverse geocoding optional — keep clean coordinates
        }

        const now = new Date().toISOString();
        const updated: ManagedDevice = {
          ...targetDevice,
          latitude,
          longitude,
          accuracy: Math.round(accuracy),
          lastLocationLabel: label,
          lastSeenAt: now,
          locationHistory: [
            {
              id: generateId('loc'),
              latitude,
              longitude,
              accuracy: Math.round(accuracy),
              label,
              timestamp: now,
            },
            ...targetDevice.locationHistory,
          ].slice(0, 15),
        };

        onUpdateDevice(updated);
        onSelectDevice(updated.id);
        setGeoSuccess(`Live GPS pinned for ${updated.name} (±${Math.round(accuracy)}m accuracy).`);
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission denied. Please allow location access in your browser settings to pin real GPS coordinates.',
          );
        } else {
          setGeoError('Could not retrieve GPS fix right now. You can also save a location note manually below.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  function handleSaveManualLabel(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDevice || !manualLabel.trim()) return;
    const now = new Date().toISOString();
    onUpdateDevice({
      ...activeDevice,
      lastLocationLabel: manualLabel.trim(),
      lastSeenAt: now,
    });
    setManualLabel('');
    setGeoSuccess(`Updated location note for ${activeDevice.name}.`);
  }

  function handleToggleStatus(status: DeviceStatus) {
    if (!activeDevice) return;
    onUpdateDevice({
      ...activeDevice,
      status,
      lastSeenAt: new Date().toISOString(),
    });
  }

  function handleCreateDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const contact = newOwnerId === 'owner' ? undefined : familyMembers.find((f) => f.id === newOwnerId);
    const created: ManagedDevice = {
      id: generateId('dev'),
      name: newName.trim(),
      type: newType,
      ownerId: contact ? contact.id : 'owner',
      ownerName: contact ? contact.name : ownerProfile.name || 'You',
      status: 'safe',
      lastLocationLabel: 'No location recorded yet',
      latitude: null,
      longitude: null,
      accuracy: null,
      lastSeenAt: new Date().toISOString(),
      locationHistory: [],
    };
    onAddDevice(created);
    onSelectDevice(created.id);
    setNewName('');
    setShowAddForm(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
            Device Location Finder
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Pin real GPS coordinates for your mobile, laptop, tablet, or smart TV and track last-seen locations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? 'Cancel' : 'Add Device'}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateDevice}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
        >
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Device Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Wife's Mobile"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Device Type
            </label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as DeviceType)}
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="mobile">Mobile</option>
              <option value="laptop">Laptop</option>
              <option value="tablet">Tablet</option>
              <option value="tv">Smart TV</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Assigned Owner
            </label>
            <select
              value={newOwnerId}
              onChange={(e) => setNewOwnerId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="owner">{ownerProfile.name || 'You'} (owner)</option>
              {familyMembers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.role})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Save Device
          </button>
        </form>
      )}

      {geoError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300">
          {geoError}
        </div>
      )}

      {geoSuccess && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
          {geoSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Device list */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {devices.map((dev) => {
            const isSelected = activeDevice?.id === dev.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => onSelectDevice(dev.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? 'bg-blue-50/70 dark:bg-blue-950/35'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <DeviceIcon type={dev.type} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-sm text-slate-900 dark:text-slate-50 truncate">
                      {dev.name}
                    </p>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        dev.status === 'lost'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {dev.status === 'lost' ? 'Lost' : 'Safe'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {dev.ownerName} · {dev.latitude !== null ? 'GPS pinned' : 'No GPS yet'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
                    {dev.lastLocationLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Interactive Map & Device Controls */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            {activeDevice && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-50">
                    {activeDevice.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {activeDevice.latitude !== null && activeDevice.longitude !== null
                      ? `${activeDevice.latitude.toFixed(5)}, ${activeDevice.longitude.toFixed(5)}${
                          activeDevice.accuracy ? ` · ±${activeDevice.accuracy}m` : ''
                        } · ${formatTimeShort(activeDevice.lastSeenAt)}`
                      : `No live GPS coordinates yet · Updated ${formatTimeShort(activeDevice.lastSeenAt)}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocating}
                    onClick={() => void captureLiveGps(activeDevice)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {isLocating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crosshair className="w-4 h-4" />
                    )}
                    {isLocating ? 'Finding GPS...' : 'Pin Live GPS'}
                  </button>

                  {activeDevice.latitude !== null && activeDevice.longitude !== null && (
                    <a
                      href={`https://www.google.com/maps?q=${activeDevice.latitude},${activeDevice.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Map
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-[320px] sm:h-[360px] bg-slate-100 dark:bg-slate-800">
              <div ref={mapContainerRef} className="w-full h-full" />
              {tilesErrored && (
                <div className="absolute inset-0 bg-slate-100/95 dark:bg-slate-900/95 flex flex-col items-center justify-center p-6 text-center z-20">
                  <MapPin className="w-8 h-8 text-blue-700 dark:text-blue-400 mb-2" />
                  <p className="font-medium text-slate-900 dark:text-slate-100 text-sm">
                    Map tiles are currently unreachable
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    {activeDevice?.latitude != null && activeDevice?.longitude != null
                      ? `Coordinates: ${activeDevice.latitude.toFixed(5)}, ${activeDevice.longitude.toFixed(5)}`
                      : 'Click "Pin Live GPS" to capture coordinates directly from this device.'}
                  </p>
                </div>
              )}
            </div>

            {activeDevice && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleStatus(activeDevice.status === 'lost' ? 'safe' : 'lost')
                    }
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeDevice.status === 'lost'
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-red-700 hover:bg-red-800 text-white'
                    }`}
                  >
                    {activeDevice.status === 'lost' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Mark Safe
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Mark Lost / Stolen
                      </>
                    )}
                  </button>
                </div>

                {devices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteDevice(activeDevice.id)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Manual location note & History */}
          {activeDevice && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <form onSubmit={handleSaveManualLabel} className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Update location note manually (e.g., room, office, market)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="e.g., Bedroom bedside table"
                    className="flex-1 min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Save Note
                  </button>
                </div>
              </form>

              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-50">
                  Recent GPS history
                </h3>
                {activeDevice.locationHistory.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No GPS pings recorded for {activeDevice.name} yet. Click "Pin Live GPS" above to record its real location.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeDevice.locationHistory.map((loc) => (
                      <div
                        key={loc.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-900 dark:text-slate-100 truncate">{loc.label}</p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                            {loc.accuracy ? ` · ±${loc.accuracy}m` : ''}
                          </p>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {formatTimeShort(loc.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
