import { unzipSync, strFromU8 } from 'fflate'
import { downloadFramesZip } from './downloadFramesZip'
import type { Frame } from '../../../types'

// ZIP em lote — empacota frames selecionados em um único download

const downloadBlobMock = vi.hoisted(() => vi.fn())
vi.mock('../../../shared/utils/download', () => ({ downloadBlob: downloadBlobMock }))

function makeFrame(id: string, time: number, content: string): Frame {
  return { id, time, dataUrl: `data:image/jpeg;base64,${btoa(content)}`, source: 'manual' }
}

async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

beforeEach(() => downloadBlobMock.mockClear())

describe('downloadFramesZip', () => {
  it('não baixa nada com lista vazia', async () => {
    await downloadFramesZip([])
    expect(downloadBlobMock).not.toHaveBeenCalled()
  })

  it('gera ZIP com um arquivo por frame e nomes com timestamp', async () => {
    await downloadFramesZip([makeFrame('a', 1, 'AAA'), makeFrame('b', 2.5, 'BBB')])

    expect(downloadBlobMock).toHaveBeenCalledTimes(1)
    const [blob, name] = downloadBlobMock.mock.calls[0]
    expect(name).toBe('frames.zip')
    expect((blob as Blob).type).toBe('application/zip')

    const entries = unzipSync(await blobToBytes(blob as Blob))
    const names = Object.keys(entries).sort()
    expect(names).toEqual(['frame-00-01-000.jpg', 'frame-00-02-500.jpg'])
    expect(strFromU8(entries['frame-00-01-000.jpg'])).toBe('AAA')
    expect(strFromU8(entries['frame-00-02-500.jpg'])).toBe('BBB')
  })

  it('desambigua nomes de frames com o mesmo timestamp', async () => {
    await downloadFramesZip([makeFrame('a', 1, 'AAA'), makeFrame('b', 1, 'BBB')])

    const [blob] = downloadBlobMock.mock.calls[0]
    const entries = unzipSync(await blobToBytes(blob as Blob))
    expect(Object.keys(entries).sort()).toEqual(['frame-00-01-000-2.jpg', 'frame-00-01-000.jpg'])
  })
})
