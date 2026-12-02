
import { useTranslation } from 'react-i18next'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LanguageSelector() {
  const { i18n } = useTranslation()

  return (
    <div className="flex items-center gap-1">
      <Globe className="mr-1 size-4 text-muted-foreground" />

      <Button
        variant={i18n.language === 'fi' ? 'secondary' : 'ghost'}
        size="sm"
        onClick={() => void i18n.changeLanguage('fi')}
      >
        FI
      </Button>

      <Button
        variant={i18n.language === 'en' ? 'secondary' : 'ghost'}
        size="sm"
        onClick={() => void i18n.changeLanguage('en')}
      >
        EN
      </Button>
    </div>
  )
}
