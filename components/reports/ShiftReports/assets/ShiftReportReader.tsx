import { useMemo, useState } from 'react'
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ChefHat,
  ClipboardList,
  Clock,
  Sparkles,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from 'lucide-react-native'
import ImageViewerModal from '@/components/live/AlertWall/assets/ImageViewerModal'
import type { GalleryPhoto } from '@/components/live/AlertWall/hook/galleryItems'
import { FadeSlideIn } from '@/components/motion/AnimatedPrimitives'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { hapticLight } from '@/libs/haptics'
import { useLanguage } from '@/libs/i18n'
import {
  photosOfSheet,
  type Block,
  type CoverData,
  type Sheet,
  type SheetImage,
  type SheetSection,
  type SummaryLine,
  type SummarySection,
} from '../hook/sheetModel'

/*  LECTOR MÓVIL DE LAS HOJAS DEL INFORME POR TURNO
 *
 *  Pinta las mismas hojas que genera buildSheets (sheetModel.ts, idéntico a reportes365 e insights365), adaptadas a
 *  lectura vertical en el teléfono:
 *  - Fichas de sección arriba para filtrar rápido.
 *  - Portada con foto del local, fecha y turno.
 *  - Resumen del reporte agrupado por momento del servicio (tarjetas) o árbol Adaptativo.
 *  - Métricas de cocina con los 3 KPIs y la tabla por plato marcando excesos.
 *  - Tablas de demoras, barra y toques con scroll horizontal cuando haga falta.
 *  - Fotos ampliables en ImageViewerModal; en novedades se enseñan 3 y el resto tras «Ver las N restantes».
 */

const SECTION_LABELS: Record<'es' | 'en', Record<SheetSection, string>> = {
  es: {
    cover: 'Portada',
    summary: 'Resumen',
    firstAttention: '1.ª atención',
    prep: 'Preparación',
    cleaning: 'Limpieza',
    touches: 'Toques',
    novelties: 'Novedades',
  },
  en: {
    cover: 'Cover',
    summary: 'Summary',
    firstAttention: '1st attention',
    prep: 'Preparation',
    cleaning: 'Cleaning',
    touches: 'Touches',
    novelties: 'Novelties',
  },
}

const SUMMARY_GROUP_LABEL: Record<'es' | 'en', Record<SummarySection, string>> = {
  es: {
    preshift: 'Pre-shift',
    tables: 'Mesas',
    firstAttention: 'Primera atención',
    kitchen: 'Cocina',
    bar: 'Barra',
    cleaning: 'Limpieza',
    managers: 'Gerentes',
    floor: 'Salón',
  },
  en: {
    preshift: 'Pre-shift',
    tables: 'Tables',
    firstAttention: 'First attention',
    kitchen: 'Kitchen',
    bar: 'Bar',
    cleaning: 'Cleaning',
    managers: 'Managers',
    floor: 'Floor',
  },
}

const COVER_SHIFT_LABEL: Record<'es' | 'en', Record<'day' | 'night' | 'all', string>> = {
  es: { day: 'TURNO DIURNO', night: 'TURNO NOCTURNO', all: 'TURNO ÚNICO' },
  en: { day: 'DAY SHIFT', night: 'NIGHT SHIFT', all: 'SINGLE SHIFT' },
}

const SUMMARY_GROUP_ORDER: SummarySection[] = ['tables', 'firstAttention', 'kitchen', 'cleaning', 'bar', 'managers', 'preshift', 'floor']

// Icono y acento de la paleta de Amazonas para cada momento del servicio en el Resumen del reporte
const SUMMARY_GROUP_STYLE: Record<
  SummarySection,
  { icon: LucideIcon; light: string; dark: string; bg: string }
> = {
  tables: { icon: UtensilsCrossed, light: '#177406', dark: '#8be070', bg: 'rgba(41, 197, 12, 0.14)' },
  firstAttention: { icon: Clock, light: '#946512', dark: '#e6bc63', bg: 'rgba(217, 164, 65, 0.16)' },
  kitchen: { icon: ChefHat, light: '#9a5d26', dark: '#dda068', bg: 'rgba(181, 118, 59, 0.16)' },
  cleaning: { icon: Sparkles, light: '#4f6b57', dark: '#8fb89a', bg: 'rgba(79, 107, 87, 0.18)' },
  bar: { icon: Wine, light: '#813b1e', dark: '#d2936b', bg: 'rgba(129, 59, 30, 0.18)' },
  managers: { icon: UserCheck, light: '#177406', dark: '#8be070', bg: 'rgba(41, 197, 12, 0.14)' },
  preshift: { icon: ClipboardList, light: '#7d621b', dark: '#d2b158', bg: 'rgba(217, 164, 65, 0.16)' },
  floor: { icon: Users, light: '#564e40', dark: '#b3aa96', bg: 'rgba(136, 132, 127, 0.16)' },
}

const INITIAL_NOVELTIES = 3

function CoverCard({ cover, lang }: { cover: CoverData; lang: 'es' | 'en' }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const whenText = cover.when
    ? lang === 'en'
      ? `${cover.when.weekday}, ${cover.when.month} ${cover.when.day}, ${cover.when.year}`
      : `${cover.when.weekday}, ${cover.when.day} de ${cover.when.month} de ${cover.when.year}`
    : cover.date

  return (
    <View style={[styles.coverCard, { backgroundColor: '#25211a', borderColor: palette.line }]}>
      {cover.image ? (
        <Image source={{ uri: cover.image }} style={[StyleSheet.absoluteFill, styles.coverBgImage]} resizeMode='cover' />
      ) : null}
      <View style={styles.coverOverlay}>
        <View style={styles.coverTopRow}>
          <View style={styles.shiftPill}>
            <Text style={styles.shiftPillText}>{COVER_SHIFT_LABEL[lang][cover.shiftKey]}</Text>
          </View>
          <Text style={styles.coverDateShort}>{cover.date}</Text>
        </View>
        <View style={styles.coverBottom}>
          {cover.franchise ? <Text style={styles.coverFranchise}>{cover.franchise.toUpperCase()}</Text> : null}
          <Text style={styles.coverName}>{cover.name}</Text>
          <Text style={styles.coverWhen}>{whenText}</Text>
        </View>
      </View>
    </View>
  )
}

function SummaryBlock({ lines, lang }: { lines: SummaryLine[]; lang: 'es' | 'en' }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const isEn = lang === 'en'

  const grouped = useMemo(() => {
    const map = new Map<SummarySection, SummaryLine[]>()
    for (const line of lines) {
      const list = map.get(line.section) ?? []
      list.push(line)
      map.set(line.section, list)
    }
    return SUMMARY_GROUP_ORDER.filter(section => map.has(section)).map(section => ({
      section,
      title: SUMMARY_GROUP_LABEL[lang][section],
      items: map.get(section) ?? [],
    }))
  }, [lines, lang])

  return (
    <View style={styles.summaryGrid}>
      {grouped.map(group => {
        const look = SUMMARY_GROUP_STYLE[group.section]
        const Icon = look.icon
        const iconColor = scheme === 'dark' ? look.dark : look.light
        return (
          <View key={group.section} style={[styles.summaryGroup, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
            <View style={styles.summaryGroupHead}>
              <View style={[styles.summaryIconBadge, { backgroundColor: look.bg }]}>
                <Icon size={14} color={iconColor} strokeWidth={2.2} />
              </View>
              <Text style={[styles.summaryGroupTitle, { color: palette.muted }]}>{group.title.toUpperCase()}</Text>
            </View>
            <View style={styles.summaryRows}>
              {group.items.map((item, index) => {
                if (item.kind === 'row') {
                  const numeric = Number.parseInt(item.value, 10)
                  const warn = Boolean(item.delays && Number.isFinite(numeric) && numeric > 0)
                  return (
                    <View key={`${group.section}-${index}`} style={[styles.kvRow, index > 0 && { borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                      <Text style={[styles.kvLabel, { color: palette.text }]}>{item.label}</Text>
                      <Text style={[styles.kvValue, { color: warn ? palette.danger : palette.text }]}>
                        {item.value || '—'}
                      </Text>
                    </View>
                  )
                }
                if (item.kind === 'group') {
                  return (
                    <View key={`${group.section}-${index}`} style={[styles.subGroup, index > 0 && { borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                      <Text style={[styles.subGroupTitle, { color: palette.text }]}>{item.title}</Text>
                      <View style={styles.subGroupItems}>
                        {item.items.map((sub, subIndex) => (
                          <View key={subIndex} style={[styles.subChip, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                            <Text style={[styles.subChipLabel, { color: palette.muted }]}>{sub.label || 'Dato'}</Text>
                            <Text style={[styles.subChipValue, { color: palette.text }]}>{sub.value || '—'}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )
                }
                return (
                  <View key={`${group.section}-${index}`} style={[styles.absentBox, index > 0 && { borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                    <Text style={[styles.absentText, { color: palette.muted }]}>
                      {isEn ? 'No touches recorded: ' : 'Sin toques registrados: '}
                      {item.names.join(', ')}
                    </Text>
                  </View>
                )
              })}
            </View>
          </View>
        )
      })}
    </View>
  )
}

function TableBlock({ header, rows }: { header: string[]; rows: string[][] }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const wide = header.length > 4

  const tableContent = (
    <View style={[styles.table, { borderColor: palette.line }]}>
      <View style={[styles.tableRow, styles.tableHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
        {header.map((col, index) => (
          <Text
            key={index}
            style={[styles.tableCell, styles.tableHeadText, { color: palette.muted }, wide && styles.wideCell]}
            numberOfLines={2}
          >
            {col}
          </Text>
        ))}
      </View>
      {rows.map((row, rowIndex) => (
        <View
          key={rowIndex}
          style={[
            styles.tableRow,
            { backgroundColor: rowIndex % 2 === 1 ? palette.ctl : palette.surface, borderBottomColor: palette.line },
          ]}
        >
          {row.map((cell, cellIndex) => (
            <Text
              key={cellIndex}
              style={[
                styles.tableCell,
                { color: palette.text, fontWeight: cellIndex === 0 ? '700' : '500' },
                wide && styles.wideCell,
              ]}
              numberOfLines={2}
            >
              {cell || '—'}
            </Text>
          ))}
        </View>
      ))}
    </View>
  )

  return wide ? (
    <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
      {tableContent}
    </ScrollView>
  ) : (
    tableContent
  )
}

function ImagesStrip({
  images,
  fit = 'cover',
  onOpen,
}: {
  images: SheetImage[]
  fit?: 'cover' | 'contain'
  onOpen: (photos: GalleryPhoto[]) => void
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const valid = images.filter((item): item is SheetImage & { src: string } => Boolean(item.src))
  if (valid.length === 0) return null

  const gallery: GalleryPhoto[] = valid.map(item => ({ src: item.src, caption: item.caption }))

  return (
    <View style={styles.photoGrid}>
      {valid.map((item, index) => (
        <Pressable
          key={`${item.src}-${index}`}
          onPress={() => onOpen(gallery)}
          style={[
            styles.photoCard,
            { backgroundColor: palette.soft, borderColor: palette.line },
            valid.length > 1 && styles.photoHalf,
          ]}
        >
          <Image source={{ uri: item.src }} style={styles.photoImg} resizeMode='stretch' />
          {item.caption ? (
            <View style={[styles.photoCaptionBox, { backgroundColor: palette.ctl, borderTopColor: palette.line }]}>
              <Text style={[styles.photoCaption, { color: palette.text }]} numberOfLines={2}>
                {item.caption}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  )
}

function SheetCard({
  sheet,
  lang,
  onOpenGallery,
}: {
  sheet: Sheet
  lang: 'es' | 'en'
  onOpenGallery: (title: string, photos: GalleryPhoto[]) => void
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const isEn = lang === 'en'

  if (sheet.cover) {
    return <CoverCard cover={sheet.cover} lang={lang} />
  }

  const openFromBlock = (photos: GalleryPhoto[]) => {
    const all = photosOfSheet(sheet)
    onOpenGallery(sheet.title || sheet.label, all.length > 0 ? all : photos)
  }

  const renderBlock = (block: Block, index: number) => {
    if (block.type === 'summary') {
      return <SummaryBlock key={index} lines={block.lines} lang={lang} />
    }
    if (block.type === 'dynamic') {
      return (
        <View key={index} style={styles.dynamicWrap}>
          {block.nodes.map((node, nodeIndex) => (
            <View key={nodeIndex} style={[styles.summaryGroup, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <View style={styles.kvRow}>
                <Text style={[styles.kvLabel, { color: palette.text, fontWeight: '700' }]}>{node.key}</Text>
                {node.value ? <Text style={[styles.kvValue, { color: palette.text }]}>{node.value}</Text> : null}
              </View>
              {node.children.map((child, childIndex) => (
                <View key={childIndex} style={[styles.kvRow, { borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <Text style={[styles.kvLabel, { color: palette.muted }]}>{child.key}</Text>
                  <Text style={[styles.kvValue, { color: palette.text }]}>{child.value || '—'}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )
    }
    if (block.type === 'metrics') {
      return (
        <View key={index} style={styles.metricsWrap}>
          <View style={styles.kpiRow}>
            {block.kpis.map(kpi => (
              <View
                key={kpi.kind}
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor: kpi.warn ? palette.dangerBg : palette.ctl,
                    borderColor: kpi.warn ? palette.danger : palette.line,
                  },
                ]}
              >
                <Text style={[styles.kpiValue, { color: kpi.warn ? palette.danger : palette.text }]}>{kpi.value}</Text>
                <Text style={[styles.kpiLabel, { color: palette.muted }]} numberOfLines={2}>
                  {kpi.label}
                </Text>
              </View>
            ))}
          </View>
          {block.rows.length > 0 ? (
            <View style={[styles.table, { borderColor: palette.line }]}>
              <View style={[styles.tableRow, styles.tableHead, { backgroundColor: palette.ctl, borderBottomColor: palette.line }]}>
                <Text style={[styles.tableCell, styles.tableHeadText, { flex: 1.6, color: palette.muted }]}>
                  {isEn ? 'Dish' : 'Plato'}
                </Text>
                <Text style={[styles.tableCell, styles.tableHeadText, { color: palette.muted }]}>
                  {isEn ? 'Avg.' : 'Prom.'}
                </Text>
                <Text style={[styles.tableCell, styles.tableHeadText, { color: palette.muted }]}>
                  {isEn ? 'Limit' : 'Límite'}
                </Text>
                <Text style={[styles.tableCell, styles.tableHeadText, { color: palette.muted }]}>
                  {isEn ? 'Del.' : 'Dem.'}
                </Text>
              </View>
              {block.rows.map(row => (
                <View key={row.name} style={[styles.tableRow, { borderBottomColor: palette.line }]}>
                  <Text style={[styles.tableCell, { flex: 1.6, color: palette.text, fontWeight: '600' }]} numberOfLines={2}>
                    {row.name}
                  </Text>
                  <Text style={[styles.tableCell, { color: row.overLimit ? palette.danger : palette.text, fontWeight: row.overLimit ? '700' : '500' }]}>
                    {row.avg || '—'}
                  </Text>
                  <Text style={[styles.tableCell, { color: palette.muted }]}>{row.limit ?? '—'}</Text>
                  <Text style={[styles.tableCell, { color: row.delays > 0 ? palette.danger : palette.text, fontWeight: '700' }]}>
                    {row.delays}/{row.tickets}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )
    }
    if (block.type === 'table') {
      return <TableBlock key={index} header={block.header} rows={block.rows} />
    }
    if (block.type === 'text') {
      return (
        <View key={index} style={[styles.textBanner, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          {block.heading ? <Text style={[styles.bannerHeading, { color: palette.text }]}>{block.heading}</Text> : null}
          {block.line ? <Text style={[styles.bannerLine, { color: palette.muted }]}>{block.line}</Text> : null}
        </View>
      )
    }
    if (block.type === 'box') {
      return (
        <View key={index} style={[styles.textBanner, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
          <Text style={[block.size === 'title' ? styles.bannerHeading : styles.bannerLine, { color: palette.text }]}>
            {block.text}
          </Text>
        </View>
      )
    }
    if (block.type === 'preShift') {
      return (
        <View key={index} style={styles.blockStack}>
          <View style={styles.preShiftRow}>
            <View style={[styles.subChip, { flex: 1, backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <Text style={[styles.subChipLabel, { color: palette.muted }]}>{isEn ? 'Start' : 'Inicio'}</Text>
              <Text style={[styles.subChipValue, { color: palette.text }]}>{block.start || '—'}</Text>
            </View>
            <View style={[styles.subChip, { flex: 1, backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <Text style={[styles.subChipLabel, { color: palette.muted }]}>{isEn ? 'End' : 'Fin'}</Text>
              <Text style={[styles.subChipValue, { color: palette.text }]}>{block.end || '—'}</Text>
            </View>
          </View>
          <ImagesStrip images={block.images} onOpen={openFromBlock} />
        </View>
      )
    }
    if (block.type === 'images') {
      return <ImagesStrip key={index} images={block.images} fit={block.fit} onOpen={openFromBlock} />
    }
    if (block.type === 'novelty') {
      return (
        <View key={index} style={styles.blockStack}>
          {block.title ? <Text style={[styles.noveltyTitle, { color: palette.text }]}>{block.title}</Text> : null}
          {(block.meta || block.duration) ? (
            <View style={styles.metaPills}>
              {block.meta ? (
                <View style={[styles.metaPill, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
                  <Text style={[styles.metaPillText, { color: palette.text }]}>{block.meta}</Text>
                </View>
              ) : null}
              {block.duration ? (
                <View style={[styles.metaPill, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
                  <Text style={[styles.metaPillText, { color: palette.text }]}>{block.duration}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <ImagesStrip images={block.images} onOpen={openFromBlock} />
          {block.note ? (
            <View style={[styles.noteBox, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
              <Text style={[styles.noteText, { color: palette.text }]}>{block.note}</Text>
            </View>
          ) : null}
        </View>
      )
    }
    return null
  }

  return (
    <View style={[styles.sheetCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.sheetHeader}>
        <Text style={[styles.sheetSectionTag, { color: palette.liveText }]}>{SECTION_LABELS[lang][sheet.section].toUpperCase()}</Text>
        {sheet.title ? <Text style={[styles.sheetTitle, { color: palette.text }]}>{sheet.title}</Text> : null}
      </View>
      <View style={styles.sheetBody}>{sheet.blocks.map(renderBlock)}</View>
    </View>
  )
}

export default function ShiftReportReader({
  sheets,
  establishmentName,
  activeSection,
  noveltyLimit = INITIAL_NOVELTIES,
}: {
  sheets: Sheet[]
  establishmentName: string
  activeSection: SheetSection | null
  noveltyLimit?: number
}) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const lang = useLanguage()
  const isEn = lang === 'en'
  const [viewer, setViewer] = useState<{ title: string; items: GalleryPhoto[] } | null>(null)

  const visibleSheets = useMemo(() => {
    const filtered = activeSection ? sheets.filter(sheet => sheet.section === activeSection) : sheets
    if (activeSection === 'novelties') return filtered
    let noveltyCount = 0
    return filtered.filter(sheet => {
      if (sheet.section !== 'novelties') return true
      noveltyCount += 1
      return noveltyCount <= noveltyLimit
    })
  }, [sheets, activeSection, noveltyLimit])

  const hiddenNovelties = useMemo(() => {
    if (activeSection !== null) return 0
    const total = sheets.filter(sheet => sheet.section === 'novelties').length
    return Math.max(0, total - noveltyLimit)
  }, [sheets, activeSection, noveltyLimit])

  if (sheets.length === 0) {
    return (
      <View style={[styles.emptyBox, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
        <Text style={[styles.emptyTitle, { color: palette.text }]}>
          {isEn ? 'This report has no pages yet.' : 'Este informe todavía no tiene páginas.'}
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.sheetsList}>
        {visibleSheets.map((sheet, index) => (
          <FadeSlideIn key={sheet.key} index={index}>
            <SheetCard
              sheet={sheet}
              lang={lang}
              onOpenGallery={(title, items) => {
                hapticLight()
                setViewer({ title, items })
              }}
            />
          </FadeSlideIn>
        ))}

        {hiddenNovelties > 0 ? (
          <View style={styles.loadingMoreRow}>
            <ActivityIndicator size='small' color={palette.tint} />
            <Text style={[styles.loadingMoreText, { color: palette.muted }]}>
              {isEn ? 'Loading more novelties…' : 'Cargando más novedades…'}
            </Text>
          </View>
        ) : null}
      </View>

      {viewer ? (
        <ImageViewerModal
          visible
          items={viewer.items}
          heading={viewer.title}
          subheading={establishmentName}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  sectionChips: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
  },
  sectionChip: {
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  sheetsList: {
    paddingHorizontal: 14,
    gap: 12,
  },
  coverCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 170,
    position: 'relative',
  },
  coverBgImage: {
    opacity: 0.35,
  },
  coverOverlay: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    gap: 24,
    backgroundColor: 'rgba(28, 25, 19, 0.58)',
  },
  coverTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  shiftPill: {
    backgroundColor: '#29c50c',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  shiftPillText: {
    color: '#0d2a06',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  coverDateShort: {
    color: '#efe7d4',
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  coverBottom: {
    gap: 3,
  },
  coverFranchise: {
    color: '#b3aa96',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  coverName: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
  },
  coverWhen: {
    color: '#e5dac4',
    fontSize: 14,
    fontWeight: '500',
  },
  sheetCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sheetHeader: {
    gap: 2,
  },
  sheetSectionTag: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
  },
  sheetBody: {
    gap: 10,
  },
  summaryGrid: {
    gap: 8,
  },
  summaryGroup: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 6,
  },
  summaryGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  summaryIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryGroupTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryRows: {
    gap: 2,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  kvLabel: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 18,
  },
  kvValue: {
    fontSize: 14.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  subGroup: {
    paddingTop: 8,
    gap: 6,
  },
  subGroupTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  subGroupItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  subChip: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 96,
    gap: 1,
  },
  subChipLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  subChipValue: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  absentBox: {
    paddingTop: 8,
  },
  absentText: {
    fontSize: 12.5,
  },
  dynamicWrap: {
    gap: 8,
  },
  metricsWrap: {
    gap: 10,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  table: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 7,
    paddingHorizontal: 8,
    gap: 6,
  },
  tableHead: {
    paddingVertical: 8,
  },
  tableCell: {
    flex: 1,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  wideCell: {
    flex: 0,
    width: 78,
  },
  tableHeadText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textBanner: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 3,
  },
  bannerHeading: {
    fontSize: 14,
    fontWeight: '700',
  },
  bannerLine: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  blockStack: {
    gap: 8,
  },
  preShiftRow: {
    flexDirection: 'row',
    gap: 8,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoCard: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoHalf: {
    width: '48.5%',
  },
  photoImg: {
    width: '100%',
    aspectRatio: 16 / 10,
  },
  photoCaptionBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  photoCaption: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  noveltyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  noteBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  noteText: {
    fontSize: 13,
    lineHeight: 19,
  },
  loadingMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  loadingMoreText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyBox: {
    marginHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    textAlign: 'center',
  },
})
