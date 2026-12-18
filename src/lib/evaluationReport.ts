import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Assessment, EvaluationOutcome } from './preEvaluation'

type Fields = Record<string, string | number | undefined | null>
type ReportSubject = {
  semester?: number; btuSubjectCode?: string; btuSubjectTitle?: string; credits?: number
  subjectTitle?: string; previousUniversitySubjectTitle?: string; assessment?: Assessment
  equalized?: string; mark?: string | number; grade?: string; transferCreditStatus?: string
  examBatchSr?: string; examBatch?: string; examSessionSr?: string; examSession?: string
}
type Report = {
  profile: { personalDetails?: Fields; academicDetails?: Fields; admissionBatch?: string }
  course?: string
  application?: Fields | null
  outcome?: EvaluationOutcome | null
  subjects: ReportSubject[]
}
type Value = string | number | undefined | null
type Row = Value[]
const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const child = (element: Element, name: string) => Array.from(element.children).find(node => node.localName === name)
const children = (element: Element, name: string) => Array.from(element.children).filter(node => node.localName === name)
const display = (value: Value) => String(value ?? '').trim() || '-'
const read = (element: Element) => Array.from(element.getElementsByTagNameNS(ns, 't')).map(node => node.textContent).join('')

function write(cell: Element, value: Value) {
  const document = cell.ownerDocument
  const paragraph = child(cell, 'p') ?? cell.appendChild(document.createElementNS(ns, 'w:p'))
  const run = child(paragraph, 'r') ?? paragraph.appendChild(document.createElementNS(ns, 'w:r'))
  for (const other of children(cell, 'p')) if (other !== paragraph) other.remove()
  for (const element of Array.from(paragraph.children)) if (element !== run && element.localName !== 'pPr') element.remove()
  for (const element of Array.from(run.children)) if (element.localName !== 'rPr') element.remove()
  const text = document.createElementNS(ns, 'w:t')
  text.textContent = display(value)
  run.appendChild(text)
  child(child(cell.parentElement!, 'trPr') ?? cell.parentElement!, 'trHeight')?.remove()
}

function appendRow(table: Element, template: Element, values: Row) {
  const row = template.cloneNode(true) as Element
  children(row, 'tc').forEach((cell, index) => write(cell, values[index]))
  table.appendChild(row)
}

function fillTemplate(xml: XMLDocument, report: Report) {
  const body = xml.getElementsByTagNameNS(ns, 'body')[0]
  const tables = children(body, 'tbl')
  if (tables.length !== 9) throw new Error('The course mapping template is not in the expected format.')
  const application = report.application ?? {}
  const personal = report.profile.personalDetails ?? {}
  const academic = report.profile.academicDetails ?? {}
  const values: Row[] = [
    [application.fullName ?? personal.name, application.fatherName ?? personal.fatherName, application.motherName ?? personal.motherName,
      application.dateOfBirth ?? personal.dateOfBirth, application.gender ?? personal.gender, application.nationality ?? personal.nationality,
      application.governmentId ?? personal.governmentId, application.email ?? personal.email, application.mobile ?? personal.mobileNumber,
      application.permanentAddress ?? personal.permanentAddress, application.residentialAddress ?? personal.correspondenceAddress, application.emergencyContact],
    [application.faculty, application.programme ?? report.course ?? academic.nameOfPrograme, application.programmeLevel,
      application.admissionBatch ?? report.profile.admissionBatch],
    [application.institutionName ?? academic.parentUniversity, application.institutionCountry, application.institutionState,
      application.educationMode, application.academicSystem, application.creditSystem, application.gradingSystem],
    [application.previousProgramme, application.programmeDuration,
      [application.academicStartYear, application.academicEndYear].filter(Boolean).join(' – '),
      application.lastExamination, application.academicStanding],
  ]
  values.forEach((group, i) => {
    // The previous-institution table has no column header in the supplied document.
    const details = children(tables[i], 'tr').slice(i === 2 ? 0 : 1)
    details.forEach((row, index) => write(children(row, 'tc')[1], group[index]))
  })

  const transfers: Row[] = []
  const deficiencies: Row[] = []
  const pending = new Map<string, Row[]>()
  const sorted = [...report.subjects].sort((a, b) => (Number(a.semester) || 0) - (Number(b.semester) || 0))
  for (const subject of sorted) {
    const base = [subject.semester, subject.btuSubjectCode, subject.btuSubjectTitle, subject.credits]
    const assessment = subject.assessment
    if (!assessment) {
      const legacy = subject
      if (['equalized', 'equivalent', 'partially equivalent'].includes(String(legacy.equalized).toLowerCase())) {
        transfers.push([...base, legacy.subjectTitle, legacy.mark, legacy.grade, legacy.transferCreditStatus])
      } else if (['reappear', 're-submission', 'improvement'].includes(String(legacy.equalized).toLowerCase())) {
        const heading = `Academic period: ${display(legacy.examBatchSr ?? legacy.examBatch)}    Exam session: ${display(legacy.examSessionSr ?? legacy.examSession)}`
        pending.set(heading, [...(pending.get(heading) ?? []), base])
      }
      continue
    }
    switch (assessment.assessmentStatus) {
      case 'Equivalent':
      case 'Partially Equivalent':
        transfers.push([...base, subject.previousUniversitySubjectTitle ?? subject.subjectTitle,
          assessment.previousUniversityCredit, assessment.grade, assessment.transferCreditStatus])
        break
      case 'Prerequisite Deficiency':
        deficiencies.push([...base, assessment.examSession, assessment.subjectCategory])
        break
      case 'Appear Exam':
      case 'Improvement': {
        const heading = `Academic period (SR): ${display(assessment.academicPeriodSr)}    Exam session (SR): ${display(assessment.examSessionSr)}\n` +
          `Academic period (UR): ${display(assessment.academicPeriodUr)}    Exam session (UR): ${display(assessment.examSessionUr)}`
        pending.set(heading, [...(pending.get(heading) ?? []), base])
        break
      }
    }
  }
  for (const [table, data] of [[tables[4], transfers], [tables[5], deficiencies]] as const) {
    const [header, template, ...extra] = children(table, 'tr')
    const props = child(header, 'trPr') ?? header.insertBefore(xml.createElementNS(ns, 'w:trPr'), header.firstChild)
    props.appendChild(xml.createElementNS(ns, 'w:tblHeader'))
    for (const row of [template, ...extra]) row.remove()
    for (const row of data.length ? data : [[]]) appendRow(table, template, row)
  }

  const [section, header, sample, ...extra] = children(tables[6], 'tr')
  for (const row of [section, header, sample, ...extra]) row.remove()
  tables[7].remove()
  if (!pending.size) pending.set('Academic period: -    Exam session: -', [[]])
  for (const [heading, data] of pending) {
    appendRow(tables[6], section, [heading.replace('\n', '   ')])
    tables[6].appendChild(header.cloneNode(true))
    for (const row of data) appendRow(tables[6], sample, row)
  }

  const outcome = report.outcome
  const totals = ['162 Credits', '-', '-', '-', '30 Credits', outcome?.completionPeriod,
    outcome?.prerequisiteCompliance, outcome?.semesterEntryEligibility]
  children(tables[8], 'tr').slice(1).forEach((row, index) => write(children(row, 'tc')[2], totals[index]))
}

export async function downloadEvaluationReport(studentId: string, format: 'word' | 'pdf') {
  const query = new URLSearchParams({ studentId, report: '1' })
  const [response, template] = await Promise.all([
    fetch('/api/pre-evaluation?' + query), fetch('/templates/svu-course-mapping.docx'),
  ])
  const report = await response.json()
  if (!response.ok) throw new Error(report.error || 'Could not load the completed evaluation.')
  if (!template.ok) throw new Error('Could not load the course mapping template.')
  const files = unzipSync(new Uint8Array(await template.arrayBuffer()))
  const xml = new DOMParser().parseFromString(strFromU8(files['word/document.xml']), 'application/xml')
  fillTemplate(xml, report)
  const name = String(report.application?.fullName || report.profile.personalDetails?.name || 'student')
    .replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80) || 'student'
  const filename = name + '-course-mapping'
  if (format === 'pdf') {
    await downloadPdf(xml, filename)
    return
  }
  files['word/document.xml'] = strToU8(new XMLSerializer().serializeToString(xml))
  const bytes = new Uint8Array(zipSync(files))
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename + '.docx'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function downloadPdf(xml: XMLDocument, filename: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const pdf = new jsPDF({ format: 'a4', unit: 'mm' })
  pdf.setProperties({ title: 'SVU Course Mapping and Semester Placement' })
  const margin = 15
  let y = margin
  const body = xml.getElementsByTagNameNS(ns, 'body')[0]
  for (const element of Array.from(body.children)) {
    if (element.localName === 'tbl') {
      const [first, ...rest] = children(element, 'tr')
      if (!first) continue
      const columnCount = children(child(element, 'tblGrid') ?? element, 'gridCol').length
      const asRow = (row: Element) => children(row, 'tc').map(cell => {
        const span = child(child(cell, 'tcPr') ?? cell, 'gridSpan')
        return { content: read(cell) || '-', colSpan: Number(span?.getAttributeNS(ns, 'val')) || 1 }
      })
      const firstCell = children(first, 'tc')[0]
      const hasHeader = !!firstCell && /^(Particulars|Semester|Sl\. No\.)$/.test(read(firstCell).trim())
      autoTable(pdf, {
        startY: y, margin, theme: 'grid',
        head: hasHeader ? [asRow(first)] : undefined, body: (hasHeader ? rest : [first, ...rest]).map(asRow),
        styles: { font: 'times', fontSize: columnCount > 5 ? 8 : 10, cellPadding: 2, overflow: 'linebreak', textColor: 20, lineColor: 150 },
        headStyles: { fillColor: [250, 230, 215], textColor: 20 }, rowPageBreak: 'avoid',
        didDrawCell: data => { y = data.cell.y + data.cell.height + 5 },
      })
      continue
    }
    if (element.localName !== 'p') continue
    const text = read(element).trim()
    if (!text) continue
    const heading = /^(SECTION|[123]\.\d|Academic\s+Prerequisite|Pending Subjects|FINAL CREDIT|Conditions of Approval)/i.test(text)
    const title = /^(Swami Vivekanand University|CREDIT TRANSFER APPLICATION|APPLICATION FOR CREDIT TRANSFER)/.test(text)
    const lineHeight = heading || title ? 5 : 4.5
    pdf.setFont('times', heading || title ? 'bold' : 'normal')
    pdf.setFontSize(heading || title ? 12 : 10)
    const lines: string[] = pdf.splitTextToSize(text, 210 - 2 * margin)
    if (y + lines.length * lineHeight + (heading ? 14 : 0) > 282) { pdf.addPage(); y = margin }
    lines.forEach((line, index) => pdf.text(line, title ? 105 : margin, y + index * lineHeight, { align: title ? 'center' : 'left' }))
    y += lines.length * lineHeight + 3
  }
  pdf.save(filename + '.pdf')
}
