<?php
/**
 * Plugin Name: EU Consent Passport
 * Plugin URI:  https://cookiepassport.eu
 * Description: Negociación bilateral de cookies UE (EU Consent Passport v1.0) en <10 ms con Google Consent Mode v2, WP Consent API y banner fallback ultraligero.
 * Version:     0.1.0
 * Author:      EU Consent Passport Contributors
 * License:     GPL-2.0-or-later
 * Text Domain: eu-consent-passport
 */

if (!defined('ABSPATH')) {
    exit;
}

define('EUCP_VERSION', '0.1.0');
define('EUCP_OPTION_KEY', 'eucp_settings');
define('EUCP_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('EUCP_PLUGIN_URL', plugin_dir_url(__FILE__));

require_once EUCP_PLUGIN_DIR . 'includes/admin-settings.php';

/**
 * Default plugin settings tailored for standard EU WordPress / WooCommerce sites.
 */
function eucp_default_settings(): array {
    return [
        'enabled'                  => 1,
        'policy_version'           => '2026-01',
        'policy_url'               => get_privacy_policy_url() ?: home_url('/politica-de-cookies'),
        'access_model'             => 'free',
        'req_functional'           => 1,
        'req_analytics_first'      => 1,
        'req_analytics_third'      => 0,
        'req_marketing_contextual' => 0,
        'req_marketing_personal'   => 0,
        'vendor_count'             => 3,
        'gcm_default_denied'       => 1,
        'enable_fallback_banner'   => 1,
        'receipt_vault_url'        => '',
    ];
}

function eucp_get_settings(): array {
    $saved = get_option(EUCP_OPTION_KEY, []);
    return wp_parse_args(is_array($saved) ? $saved : [], eucp_default_settings());
}

/**
 * Enqueue the ultra-lightweight 1.2 KB gzipped EU Consent Passport SDK early in <head>.
 */
add_action('wp_enqueue_scripts', function (): void {
    $settings = eucp_get_settings();
    if (empty($settings['enabled'])) {
        return;
    }

    wp_enqueue_script(
        'eucp-sdk',
        EUCP_PLUGIN_URL . 'assets/passport-sdk.js',
        [],
        EUCP_VERSION,
        false // Load in <head> before analytics/marketing tags
    );

    wp_enqueue_script(
        'eucp-boot',
        EUCP_PLUGIN_URL . 'assets/wp-boot.js',
        ['eucp-sdk'],
        EUCP_VERSION,
        false
    );

    $config = [
        'siteId'               => wp_parse_url(home_url(), PHP_URL_HOST) ?: '',
        'policyVersion'        => (string) $settings['policy_version'],
        'policyUrl'            => (string) $settings['policy_url'],
        'accessModel'          => (string) $settings['access_model'],
        'requestedPurposes'    => [
            'functional' => !empty($settings['req_functional']),
            'analytics'  => [
                'firstParty' => !empty($settings['req_analytics_first']),
                'thirdParty' => !empty($settings['req_analytics_third']),
            ],
            'marketing'  => [
                'contextual'   => !empty($settings['req_marketing_contextual']),
                'personalized' => !empty($settings['req_marketing_personal']),
            ],
        ],
        'thirdPartyVendorCount' => max(0, (int) $settings['vendor_count']),
        'gcmDefaultDenied'      => !empty($settings['gcm_default_denied']),
        'enableFallbackBanner'  => !empty($settings['enable_fallback_banner']),
        'receiptVaultUrl'       => (string) $settings['receipt_vault_url'],
    ];

    wp_add_inline_script(
        'eucp-boot',
        'window.EUCP_WP_CONFIG = ' . wp_json_encode($config) . ';',
        'before'
    );
}, 1);

/**
 * Register a lightweight local REST endpoint for optional GDPR Art. 7(1) receipt logging.
 */
add_action('rest_api_init', function (): void {
    register_rest_route('eu-consent-passport/v1', '/receipt', [
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $request): WP_REST_Response {
            $body = $request->get_json_params();
            if (!is_array($body) || empty($body['receiptId']) || empty($body['siteId'])) {
                return new WP_REST_Response(['ok' => false, 'error' => 'Invalid receipt'], 400);
            }

            $entry = [
                'receiptId'     => sanitize_text_field((string) $body['receiptId']),
                'siteId'        => sanitize_text_field((string) $body['siteId']),
                'policyVersion' => sanitize_text_field((string) ($body['policyVersion'] ?? '')),
                'matchedPattern'=> sanitize_text_field((string) ($body['matchedPattern'] ?? '')),
                'timestamp'     => sanitize_text_field((string) ($body['timestamp'] ?? gmdate('c'))),
            ];

            $recent = get_option('eucp_recent_receipts', []);
            if (!is_array($recent)) {
                $recent = [];
            }
            array_unshift($recent, $entry);
            update_option('eucp_recent_receipts', array_slice($recent, 0, 100), false);

            return new WP_REST_Response(['ok' => true, 'stored' => true], 201);
        },
    ]);
});
