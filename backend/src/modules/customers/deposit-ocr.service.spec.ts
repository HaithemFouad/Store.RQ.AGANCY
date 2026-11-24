import { Types } from 'mongoose';
import { DepositOcrService } from './deposit-ocr.service';
import { CustomersFinanceService } from './customers-finance.service';

const mockRecognize = jest.fn();
const mockTerminate = jest.fn().mockResolvedValue(undefined);

jest.mock('tesseract.js', () => ({
  createWorker: jest.fn(async () => ({
    recognize: mockRecognize,
    terminate: mockTerminate,
  })),
}));

jest.mock('sharp', () => {
  return jest.fn(() => ({
    metadata: jest.fn().mockResolvedValue({ width: 800, height: 1200 }),
    grayscale: jest.fn().mockReturnThis(),
    normalize: jest.fn().mockReturnThis(),
    resize: jest.fn().mockReturnThis(),
    png: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(Buffer.from('processed-png')),
  }));
});

describe('DepositOcrService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects path traversal and non-receipt URLs in resolveReceiptFilePath', () => {
    const service = new DepositOcrService();
    expect(service.resolveReceiptFilePath('/uploads/avatars/a.png')).toBeNull();
    expect(service.resolveReceiptFilePath('http://evil.com/a.png')).toBeNull();
    expect(
      service.resolveReceiptFilePath('/uploads/receipts/../../.env'),
    ).toBeNull();
  });

  it('extracts OCR text and confidence via tesseract.js and terminates worker', async () => {
    mockRecognize.mockResolvedValue({
      data: {
        text: 'تم تحويل مبلغ 250.00 جنيه\nرقم العملية: 987654321',
        confidence: 88.456,
      },
    });

    const service = new DepositOcrService();
    const res = await service.analyzeImageBuffer(Buffer.from('fake-image-bytes'));

    expect(res.ocrStatus).toBe('completed');
    expect(res.ocrText).toContain('250.00');
    expect(res.ocrConfidence).toBe(88.46);
    expect(res.receiptSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(mockTerminate).toHaveBeenCalledTimes(1);
  });

  it('returns ocrStatus=failed gracefully when recognition throws and still terminates worker', async () => {
    mockRecognize.mockRejectedValue(new Error('OCR engine failure'));

    const service = new DepositOcrService();
    const res = await service.analyzeImageBuffer(Buffer.from('bad-image'));

    expect(res.ocrStatus).toBe('failed');
    expect(res.ocrText).toBe('');
    expect(res.ocrConfidence).toBeNull();
    expect(mockTerminate).toHaveBeenCalledTimes(1);
  });

  it('recheckDepositOcr updates deposit OCR fields in MongoDB and returns formatted deposit', async () => {
    const depId = new Types.ObjectId();
    const custId = new Types.ObjectId();

    const depositDoc = {
      _id: depId,
      depositNumber: '482910',
      customerId: custId,
      amount: 250,
      paymentMethod: 'فودافون كاش',
      status: 'pending',
      transactionReference: '',
      receiptUrl: '/uploads/receipts/receipt-1.png',
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: null,
      internalNotes: '',
      createdAt: new Date('2026-11-23T08:00:00Z'),
    };

    const depositModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(depositDoc),
      }),
      findByIdAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...depositDoc,
          ocrText: 'Vodafone Cash 250.00 EGP Ref 554433',
          ocrConfidence: 91.2,
          ocrStatus: 'completed',
          receiptSha256: 'abc123',
        }),
      }),
    };

    const customerModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: custId,
          customerCode: 'RQ-1001',
          displayName: 'dev',
          email: '',
          phone: '',
        }),
      }),
    };

    const ocrServiceMock = {
      analyzeReceiptUrl: jest.fn().mockResolvedValue({
        ocrText: 'Vodafone Cash 250.00 EGP Ref 554433',
        ocrConfidence: 91.2,
        ocrStatus: 'completed',
        receiptSha256: 'abc123',
        processingMs: 120,
      }),
    };

    const service = new CustomersFinanceService(
      {} as never,
      customerModel as never,
      {} as never,
      {} as never,
      depositModel as never,
      {} as never,
      { record: jest.fn() } as never,
      ocrServiceMock as never,
    );

    const formatted = await service.recheckDepositOcr(depId.toString());

    expect(ocrServiceMock.analyzeReceiptUrl).toHaveBeenCalledWith(
      '/uploads/receipts/receipt-1.png',
    );
    expect(depositModel.findByIdAndUpdate).toHaveBeenCalled();
    expect(formatted.ocrStatus).toBe('completed');
    expect(formatted.ocrText).toContain('250.00');
    expect(formatted.ocrConfidence).toBe(91.2);
  });
});
