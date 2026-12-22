'use client'

import { useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import type jsPDF from 'jspdf'
import { notify } from '@/lib/toast'

interface MemberRow {
  id: string
  username: string
  reviews: number
  averageQuality: number
  goodRate: number
  bestRepetition: number
}

interface ExportReportButtonProps {
  memberRows: MemberRow[]
  totalMembers: number
  todayReviews: number
  averageQuality: number
  successRate: number
  bestRepetition: number
  totalReviews: number
  totalGoodReviews: number
}

/** The site's own paper, ink and greens (granola-app.css); a PDF can't read the stylesheet. */
const PAPER = '#fbfaf5'
const INK = '#1d2019'
const MUTED = '#676d5d'
const OLIVE = '#40552f'
const LIME = '#d6ee7c'
const LINE = '#e4e1d5'

export default function ExportReportButton({
  memberRows,
  totalMembers,
  todayReviews,
  averageQuality,
  successRate,
  bestRepetition,
  totalReviews,
  totalGoodReviews,
}: ExportReportButtonProps) {
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      const [jsPDFModule, autoTableModule] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])
      const jsPDF = jsPDFModule.default
      const autoTable = autoTableModule.default

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const margin = 20
      const right = pageWidth - margin
      const contentWidth = right - margin

      const write = (text: string, x: number, y: number, { size = 10, color = INK, font = 'helvetica', style = 'normal', align = 'left' }: {
        size?: number; color?: string; font?: 'helvetica' | 'times'; style?: 'normal' | 'bold' | 'italic'; align?: 'left' | 'right'
      } = {}) => {
        doc.setFont(font, style).setFontSize(size).setTextColor(color)
        doc.text(text, x, y, { align })
        return doc.getTextWidth(text)
      }
      const rule = (y: number) => { doc.setDrawColor(LINE).setLineWidth(0.25).line(margin, y, right, y) }
      const paper = () => { doc.setFillColor(PAPER).rect(0, 0, pageWidth, pageHeight, 'F') }
      /** A serif heading whose last words sit under the highlighter, as on the site. */
      const heading = (lead: string, mark: string, y: number, size: number) => {
        doc.setFont('times', 'normal').setFontSize(size)
        const start = margin + doc.getTextWidth(`${lead} `)
        doc.setFont('times', 'italic')
        const width = doc.getTextWidth(mark)
        doc.setFillColor(LIME).rect(start - 0.4, y - size * 0.045, width + 0.6, size * 0.095, 'F')
        write(lead, margin, y, { size, font: 'times' })
        write(mark, start, y, { size, font: 'times', style: 'italic', color: OLIVE })
      }

      const now = new Date()
      const date = now.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
      const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

      paper()
      write('Kivora English', margin, 18, { size: 10, style: 'bold' })
      write(`${date}, ${time}`, right, 18, { size: 9, color: MUTED, align: 'right' })
      heading('O que eles', 'aprenderam.', 38, 32)
      write('Relatório dos últimos 30 dias, por aluno.', margin, 47, { size: 11, color: MUTED })

      // The figures, side by side between two hairlines.
      const figures = [
        { label: 'Notas 3 ou mais', value: totalReviews ? `${successRate}%` : '-' },
        { label: 'Nota média', value: totalReviews ? `${averageQuality.toFixed(1).replace('.', ',')}/5` : '-' },
        { label: 'Revisados hoje', value: String(todayReviews) },
        { label: 'Alunos', value: String(totalMembers) },
      ]
      rule(57)
      figures.forEach((figure, index) => {
        const x = margin + index * (contentWidth / figures.length)
        write(figure.label, x, 65, { size: 9, color: MUTED })
        write(figure.value, x, 76, { size: 24, font: 'times' })
      })
      rule(83)

      const details = [
        ['Cards acompanhados', totalReviews.toLocaleString('pt-BR')],
        ['Cards com nota 3 ou mais', totalGoodReviews.toLocaleString('pt-BR')],
        ['Maior repetição de um card', String(bestRepetition)],
      ]
      details.forEach(([label, value], index) => {
        const y = 91 + index * 9
        write(label, margin, y, { size: 10 })
        write(value, right, y, { size: 13, font: 'times', align: 'right' })
        rule(y + 3)
      })

      heading('Aluno por', 'aluno.', 132, 20)

      const painted = new Set([1])
      autoTable(doc, {
        startY: 138,
        head: [['Aluno', 'Cards', 'Nota média', 'Nota 3 ou mais', 'Maior repetição']],
        body: memberRows.map((row) => [
          row.username,
          String(row.reviews),
          row.reviews ? row.averageQuality.toFixed(1).replace('.', ',') : '-',
          row.reviews ? `${row.goodRate}%` : '-',
          String(row.bestRepetition),
        ]),
        margin: { left: margin, right: margin, top: 22, bottom: 24 },
        theme: 'plain',
        styles: { font: 'helvetica', fontSize: 10, textColor: INK, cellPadding: { top: 3.4, bottom: 3.4, left: 0, right: 2 }, lineColor: LINE, lineWidth: { bottom: 0.25 } },
        headStyles: { fontSize: 8.5, fontStyle: 'normal', textColor: MUTED },
        columnStyles: {
          0: { font: 'times', fontSize: 12.5, cellWidth: 62 },
          1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' },
        },
        didParseCell: ({ section, column, cell }) => { if (section === 'head' && column.index > 0) cell.styles.halign = 'right' },
        // Every new page gets the paper under it before the rows are drawn.
        willDrawPage: ({ pageNumber }) => { if (!painted.has(pageNumber)) { painted.add(pageNumber); paper() } },
      })

      let y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 138) + 12
      if (y > pageHeight - 40) { doc.addPage(); paper(); y = 26 }
      write('Como ler', margin, y, { size: 9, style: 'bold' })
      const notes = [
        'A nota vai de 0 a 5 e usa o último estado de cada card por pessoa. Não soma todas as tentativas.',
        'Ela é um sinal de revisão, não mede proficiência nem certifica nível CEFR. Um traço indica ausência de dados.',
      ]
      notes.forEach((line, index) => { write(line, margin, y + 5.5 + index * 4.6, { size: 9, color: MUTED }) })

      const pages = doc.getNumberOfPages()
      for (let page = 1; page <= pages; page++) {
        doc.setPage(page)
        write('Kivora English', margin, pageHeight - 12, { size: 8, color: MUTED })
        write(`Página ${page} de ${pages}`, right, pageHeight - 12, { size: 8, color: MUTED, align: 'right' })
      }

      // Save
      const filename = `kivora-relatorio-membros-${now.toISOString().slice(0, 10)}.pdf`
      doc.save(filename)
    } catch (err) {
      console.error('PDF export failed', err)
      notify.error('Não foi possível gerar o PDF. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button type="button" onClick={handleExport} disabled={loading} className="g-pill">
      {loading ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <FileDown size={18} strokeWidth={1.75} aria-hidden="true" />}
      {loading ? 'Gerando PDF…' : 'Exportar PDF'}
    </button>
  )
}
