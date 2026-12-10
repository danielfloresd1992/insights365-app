import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { parseWhatsApp, type WaInline } from '@/libs/whatsappText'

/*  TEXTO CON FORMATO DE WHATSAPP PARA REACT NATIVE
 *
 *  Pinta el árbol de parseWhatsApp (negrita, cursiva, tachado, código, listas y citas) con componentes Text/View
 *  nativos, para leer las descripciones de las alertas exactamente como llegaron al grupo.
 */

function renderInlines(nodes: WaInline[], codeBg: string, prefix = ''): React.ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${prefix}-${index}`
    if (node.type === 'text') return <Text key={key}>{node.text}</Text>
    if (node.type === 'code') {
      return (
        <Text key={key} style={[styles.inlineCode, { backgroundColor: codeBg }]}>
          {node.text}
        </Text>
      )
    }
    const style =
      node.type === 'bold'
        ? styles.bold
        : node.type === 'italic'
          ? styles.italic
          : styles.strike
    return (
      <Text key={key} style={style}>
        {renderInlines(node.children, codeBg, key)}
      </Text>
    )
  })
}

export default function WhatsAppTextRN({ text }: { text: string }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const blocks = useMemo(() => parseWhatsApp(text), [text])

  return (
    <View style={styles.root}>
      {blocks.map((block, index) => {
        if (block.type === 'pre') {
          return (
            <View key={index} style={[styles.preBox, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <Text style={[styles.preText, { color: palette.text }]}>{block.text}</Text>
            </View>
          )
        }
        if (block.type === 'quote') {
          return (
            <View key={index} style={[styles.quoteBox, { borderLeftColor: palette.tint, backgroundColor: palette.surface }]}>
              {block.lines.map((line, lineIdx) => (
                <Text key={lineIdx} style={[styles.bodyText, { color: palette.muted }]}>
                  {renderInlines(line, palette.soft, `q-${index}-${lineIdx}`)}
                </Text>
              ))}
            </View>
          )
        }
        if (block.type === 'list') {
          return (
            <View key={index} style={styles.list}>
              {block.items.map((item, itemIdx) => (
                <View key={itemIdx} style={styles.listItem}>
                  <Text style={[styles.bullet, { color: palette.muted }]}>
                    {block.ordered ? `${block.start + itemIdx}.` : '•'}
                  </Text>
                  <Text style={[styles.bodyText, styles.listBody, { color: palette.text }]}>
                    {renderInlines(item, palette.soft, `l-${index}-${itemIdx}`)}
                  </Text>
                </View>
              ))}
            </View>
          )
        }
        return (
          <View key={index} style={styles.paragraph}>
            {block.lines.map((line, lineIdx) => (
              <Text key={lineIdx} style={[styles.bodyText, { color: palette.text }]}>
                {renderInlines(line, palette.soft, `p-${index}-${lineIdx}`)}
              </Text>
            ))}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  paragraph: {
    gap: 2,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  inlineCode: {
    fontFamily: 'monospace',
    fontSize: 13,
  },
  preBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  preText: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    lineHeight: 18,
  },
  quoteBox: {
    borderLeftWidth: 3,
    paddingLeft: 10,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 2,
  },
  list: {
    gap: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bullet: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 14,
  },
  listBody: {
    flex: 1,
  },
})
