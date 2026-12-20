// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "EUConsentPassportApple",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(
            name: "PassportCore",
            targets: ["PassportCore"]
        )
    ],
    targets: [
        .target(
            name: "PassportCore",
            path: "Sources/PassportCore"
        ),
        .testTarget(
            name: "PassportCoreTests",
            dependencies: ["PassportCore"],
            path: "Tests/PassportCoreTests"
        )
    ]
)
