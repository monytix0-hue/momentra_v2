import AVFoundation
import PhotosUI
import SwiftUI
import UIKit
import Vision

struct GroupJoinQrScanner: View {
    var onCode: (String) -> Void
    var onCompanyCode: ((String) -> Void)? = nil
    var onDismiss: () -> Void

    @State private var accepted = false
    @State private var cameraDenied = false
    @State private var cameraReady = false
    @State private var photoItem: PhotosPickerItem?
    @State private var scanError: String?
    @State private var decodingUpload = false

    var body: some View {
        ZStack {
            if cameraReady, !cameraDenied {
                ScannerCameraView { raw in
                    acceptRaw(raw)
                }
                .ignoresSafeArea()
            }

            VStack {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Scan to join")
                        .font(.plusJakarta(size: 20, weight: .bold))
                        .foregroundStyle(.white)
                    Text(subtitle)
                        .font(.plusJakarta(size: 14))
                        .foregroundStyle(.white.opacity(0.7))
                    if let scanError {
                        Text(scanError)
                            .font(.plusJakarta(size: 13))
                            .foregroundStyle(Color(hex: "#F87171"))
                            .padding(.top, 4)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
                .safeAreaPadding(.top)
                Spacer()
                RoundedRectangle(cornerRadius: 24)
                    .stroke(Color(hex: "#FF7A3D"), lineWidth: 2)
                    .frame(width: 240, height: 240)
                Spacer()
                HStack(spacing: 12) {
                    PhotosPicker(
                        selection: $photoItem,
                        matching: .images,
                        photoLibrary: .shared()
                    ) {
                        Text("Upload")
                            .font(.plusJakarta(size: 15, weight: .bold))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 28)
                            .padding(.vertical, 12)
                            .background(Color(hex: "#FF7A3D").opacity(0.9), in: Capsule())
                    }
                    .disabled(decodingUpload)

                    Button("Cancel", action: onDismiss)
                        .font(.plusJakarta(size: 15, weight: .bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 28)
                        .padding(.vertical, 12)
                        .background(Color.white.opacity(0.12), in: Capsule())
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 20)
                .safeAreaPadding(.bottom)
            }
        }
        .background(Color(hex: "#131313").ignoresSafeArea())
        .task {
            let granted = await AVCaptureDevice.requestAccess(for: .video)
            cameraDenied = !granted
            cameraReady = granted
        }
        .onChange(of: photoItem) { _, item in
            guard let item else { return }
            Task { await decodeUploadedPhoto(item) }
        }
    }

    private var subtitle: String {
        if decodingUpload { return "Reading QR from photo…" }
        if cameraDenied { return "Camera access is off — upload a QR photo instead." }
        return "Point the camera at a Momentra invite QR, or upload a photo."
    }

    private func acceptRaw(_ raw: String) {
        guard !accepted else { return }
        if let company = CompanyJoinLink.parse(raw) {
            accepted = true
            if let onCompanyCode {
                onCompanyCode(company)
            } else {
                JoinCompanyInviteStore.shared.offer(company)
            }
            return
        }
        guard let code = GroupJoinLink.parse(raw) else {
            scanError = "Not a Momentra invite QR."
            return
        }
        accepted = true
        onCode(code)
    }

    private func decodeUploadedPhoto(_ item: PhotosPickerItem) async {
        decodingUpload = true
        scanError = nil
        defer {
            decodingUpload = false
            photoItem = nil
        }
        guard let data = try? await item.loadTransferable(type: Data.self),
              let uiImage = UIImage(data: data),
              let cgImage = uiImage.cgImage else {
            scanError = "Could not read that photo."
            return
        }
        let request = VNDetectBarcodesRequest()
        request.symbologies = [.qr]
        let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
        do {
            try handler.perform([request])
            guard let raw = request.results?.compactMap({ $0.payloadStringValue }).first else {
                scanError = "No invite QR found in that image."
                return
            }
            acceptRaw(raw)
        } catch {
            scanError = "No invite QR found in that image."
        }
    }
}

struct ScannerCameraView: UIViewControllerRepresentable {
    var onRaw: (String) -> Void
    var symbologies: [VNBarcodeSymbology] = [.qr]

    func makeUIViewController(context: Context) -> ScannerCameraController {
        let controller = ScannerCameraController(symbologies: symbologies)
        controller.onRaw = onRaw
        return controller
    }

    func updateUIViewController(_ uiViewController: ScannerCameraController, context: Context) {
        uiViewController.onRaw = onRaw
    }
}

final class ScannerCameraController: UIViewController, AVCaptureVideoDataOutputSampleBufferDelegate {
    var onRaw: ((String) -> Void)?
    private let session = AVCaptureSession()
    private let output = AVCaptureVideoDataOutput()
    private var preview: AVCaptureVideoPreviewLayer?
    private var handling = false
    private let request = VNDetectBarcodesRequest()
    private let symbologies: [VNBarcodeSymbology]

    init(symbologies: [VNBarcodeSymbology] = [.qr]) {
        self.symbologies = symbologies
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        request.symbologies = symbologies
        guard let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input) else { return }
        session.addInput(input)
        output.setSampleBufferDelegate(self, queue: DispatchQueue(label: "momentra.qr"))
        if session.canAddOutput(output) {
            session.addOutput(output)
        }
        let layer = AVCaptureVideoPreviewLayer(session: session)
        layer.videoGravity = .resizeAspectFill
        layer.frame = view.bounds
        view.layer.addSublayer(layer)
        preview = layer
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            self?.session.startRunning()
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        session.stopRunning()
    }

    func captureOutput(
        _ output: AVCaptureOutput,
        didOutput sampleBuffer: CMSampleBuffer,
        from connection: AVCaptureConnection
    ) {
        guard !handling, let pixel = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let handler = VNImageRequestHandler(cvPixelBuffer: pixel, orientation: .right, options: [:])
        try? handler.perform([request])
        guard let payload = request.results?.compactMap({ $0.payloadStringValue }).first else { return }
        handling = true
        DispatchQueue.main.async { [weak self] in
            self?.onRaw?(payload)
        }
    }
}
