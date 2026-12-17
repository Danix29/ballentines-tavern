import { useState } from 'react';
import { AXIS_INFO, TONE_AXES, TONE_QUESTIONS, applyAnswers, levelName, toneSummary, type ToneAnswers, type ToneProfile } from '@/core/tone';

interface Props {
  profile: ToneProfile;
  answers: ToneAnswers;
  onChange: (profile: ToneProfile, answers: ToneAnswers) => void;
}

/** Dos formas de llegar al mismo perfil: ajustar ejes o responder preguntas. */
export function ToneSelector({ profile, answers, onChange }: Props) {
  const [tab, setTab] = useState<'parametros' | 'preguntas'>('parametros');
  return (
    <div>
      <div className="mb-3 flex gap-2" role="tablist">
        {(['parametros', 'preguntas'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`chip flex-1 py-2 text-center ${tab === t ? 'chip-on' : ''}`} onClick={() => setTab(t)}>
            {t === 'parametros' ? 'Parámetros' : 'Preguntas'}
          </button>
        ))}
      </div>

      {tab === 'parametros'
        ? TONE_AXES.map((axis) => (
            <label key={axis} className="mb-3 block">
              <span className="flex justify-between text-sm">
                <span>{AXIS_INFO[axis].label}</span>
                <span className="text-mute">{levelName(axis, profile[axis])}</span>
              </span>
              <input type="range" min={1} max={5} step={1} value={profile[axis]} className="w-full accent-[rgb(var(--world))]" aria-label={AXIS_INFO[axis].label} aria-valuetext={levelName(axis, profile[axis])} onChange={(e) => onChange({ ...profile, [axis]: Number(e.target.value) }, answers)} />
            </label>
          ))
        : TONE_QUESTIONS.map((q) => (
            <div key={q.id} className="mb-4">
              <p className="mb-2 text-sm">{q.question}</p>
              <div className="flex flex-wrap gap-2">
                {q.options.map((option, i) => {
                  const on = answers[q.id] === i && profile[q.id] === option.value;
                  return (
                    <button key={option.label} type="button" aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`} onClick={() => { const next = { ...answers, [q.id]: i }; onChange(applyAnswers(profile, { [q.id]: i }), next); }}>
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

      <p className="narr narr-i !text-sm text-mute" aria-live="polite">{toneSummary(profile)}</p>
    </div>
  );
}
