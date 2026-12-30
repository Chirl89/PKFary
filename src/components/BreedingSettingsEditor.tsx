import type { BreedingZoneSettings } from '../types';

interface BreedingSettingsEditorProps {
  settings: BreedingZoneSettings;
  onChange: (patch: Partial<BreedingZoneSettings>) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function BreedingSettingsEditor({
  settings,
  onChange,
  disabled = false,
  compact = false,
}: BreedingSettingsEditorProps) {
  const padClass = compact ? 'px-2.5 py-2' : 'px-3 py-2.5';

  return (
    <div className="space-y-2 text-xs">
      <label
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 ${padClass} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        <div>
          <div className="font-bold text-slate-100">Autosuelta al hábitat</div>
          <div className="text-[11px] text-slate-400">
            Envía automáticamente las crías excedentes al hábitat compatible.
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={settings.autoRelease}
          onChange={(e) => onChange({ autoRelease: e.target.checked })}
          className="h-5 w-5 shrink-0 accent-emerald-400"
        />
      </label>

      {settings.autoRelease && (
        <div className="space-y-2 border-l-2 border-emerald-500/35 pl-2.5">
          <label
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 ${padClass} ${
              disabled ? 'opacity-50' : ''
            }`}
          >
            <div>
              <div className="font-bold text-slate-200">Guardar mejores en cola</div>
              <div className="text-[11px] text-slate-400">
                Conserva en cola las crías con mejor genética que los padres actuales.
              </div>
            </div>
            <input
              type="checkbox"
              disabled={disabled}
              checked={settings.autoReleaseKeepUpgrades}
              onChange={(e) => onChange({ autoReleaseKeepUpgrades: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-emerald-400"
            />
          </label>

          <label
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 ${padClass} ${
              disabled ? 'opacity-50' : ''
            }`}
          >
            <div>
              <div className="font-bold text-amber-200">Incluir Shinies en autosuelta</div>
              <div className="text-[11px] text-slate-400">
                Si está desactivado, los Shinies quedan siempre protegidos en la cola.
              </div>
            </div>
            <input
              type="checkbox"
              disabled={disabled}
              checked={settings.autoReleaseShinies}
              onChange={(e) => onChange({ autoReleaseShinies: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-amber-400"
            />
          </label>
        </div>
      )}

      <label
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 ${padClass} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        <div>
          <div className="font-bold text-slate-100">Guardar mejor para equipo</div>
          <div className="text-[11px] text-slate-400">
            Reserva 1 hueco dedicado entre Pareja y Rancho con la mejor cría para combate.
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={Boolean(settings.reserveBestForTeam)}
          onChange={(e) =>
            onChange({
              reserveBestForTeam: e.target.checked,
              ...(e.target.checked ? {} : { prioritizeTeamOverBreeders: false }),
            })
          }
          className="h-5 w-5 shrink-0 accent-sky-400"
        />
      </label>

      {settings.reserveBestForTeam && (
        <div className="border-l-2 border-sky-500/35 pl-2.5">
          <label
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 ${padClass} ${
              disabled ? 'opacity-50' : ''
            }`}
          >
            <div>
              <div className="font-bold text-sky-200">Priorizar sobre padres</div>
              <div className="text-[11px] text-slate-400">
                Si nace un ejemplar mejor que los padres, se guarda primero en el hueco de equipo.
              </div>
            </div>
            <input
              type="checkbox"
              disabled={disabled}
              checked={Boolean(settings.prioritizeTeamOverBreeders)}
              onChange={(e) => onChange({ prioritizeTeamOverBreeders: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-sky-400"
            />
          </label>
        </div>
      )}

      <label
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 ${padClass} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        <div>
          <div className="font-bold text-slate-100">Autosustituir padres por mejores</div>
          <div className="text-[11px] text-slate-400">
            Reemplaza automáticamente a los padres cuando una cría mejor alcance su etapa final (reinicia afinidad).
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={settings.autoReplaceBreeders}
          onChange={(e) => onChange({ autoReplaceBreeders: e.target.checked })}
          className="h-5 w-5 shrink-0 accent-indigo-400"
        />
      </label>
    </div>
  );
}
