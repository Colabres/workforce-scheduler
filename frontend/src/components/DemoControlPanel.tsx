import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FlaskConical,
  ChevronUp,
  RotateCcw,
  LoaderCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { OperationalRequest } from '@/types/schedule'

export type DemoEventType =
  | 'day-off'
  | 'sick-leave'
  | 'cancellation'
  | 'rescheduling'

interface Props {
  pendingEvent: OperationalRequest | null
  hasChanges: boolean
  busy: boolean
  error: string | null
  onGenerate: (event: DemoEventType) => void
  onReset: () => void
}

export default function DemoControlPanel({
  pendingEvent,
  hasChanges,
  busy,
  error,
  onGenerate,
  onReset,
}: Props) {
  const { t, i18n } = useTranslation()
  const [expanded, setExpanded] = useState(true)

  const fi = i18n.language.startsWith('fi')

  const events = [
    {
      type: 'sick-leave',
      key: 'sickLeave',
      en: 'Sick leave',
      fi: 'Sairauspoissaolo',
    },
    {
      type: 'day-off',
      key: 'dayOff',
      en: 'Day-off request',
      fi: 'Vapaapäiväpyyntö',
    },
    {
      type: 'cancellation',
      key: 'cancellation',
      en: 'Cancellation',
      fi: 'Peruutus',
    },
    {
      type: 'rescheduling',
      key: 'rescheduling',
      en: 'Rescheduling',
      fi: 'Ajan siirto',
    },
  ] as const

  const activeEvent = events.find(
    (event) =>
      event.type.replace('-', '_') === pendingEvent?.type,
  )

  const disabled = busy || hasChanges || !!pendingEvent

  const status = busy
    ? fi ? 'Käsitellään...' : 'Processing...'
    : activeEvent
      ? `${fi ? activeEvent.fi : activeEvent.en} · ${
          fi ? 'Avoin' : 'Pending'
        }`
      : hasChanges
        ? fi ? 'Tallenna muutokset ensin' : 'Save changes first'
        : t('demo.noPendingEvent')

  if (!expanded) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="border-amber-500 bg-amber-300 text-amber-950 hover:bg-amber-400"
        onClick={() => setExpanded(true)}
      >
        <FlaskConical className="size-3.5" />
        {t('demo.controls')}
      </Button>
    )
  }

  return (
    <div className="w-fit max-w-full space-y-1 rounded-lg border border-amber-500 bg-amber-50 p-2 text-amber-900">
      <div className="flex items-center gap-3">
        <FlaskConical className="size-3.5 text-amber-700" />

        <span className="text-xs font-medium">
          {t('demo.controls')}
        </span>

        <span className="ml-auto flex items-center gap-1 text-xs text-amber-700">
          {busy && (
            <LoaderCircle className="size-3 animate-spin" />
          )}
          {status}
        </span>

        <button
          type="button"
          onClick={() => setExpanded(false)}
          aria-label={t('demo.collapse')}
          className="rounded p-1 hover:bg-amber-200"
        >
          <ChevronUp className="size-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap gap-1">
        {events.map((event) => (
          <Button
            key={event.type}
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onGenerate(event.type)}
            className="h-7 border-amber-300 bg-white px-2 text-xs text-amber-950 hover:bg-amber-100"
          >
            {t(`demo.${event.key}`, {
              defaultValue: fi ? event.fi : event.en,
            })}
          </Button>
        ))}

        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            const confirmed = window.confirm(
              fi
                ? 'Palautetaanko koko demo alkutilaan? Kaikki muutokset menetetään.'
                : 'Reset the entire demo? All schedule changes will be lost.',
            )

            if (confirmed) onReset()
          }}
          className="h-7 px-2 text-xs text-amber-900 hover:bg-amber-200"
        >
          <RotateCcw className="size-3" />
          {t('demo.reset')}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}