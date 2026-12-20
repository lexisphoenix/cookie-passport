<?php
if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function (): void {
    add_options_page(
        'EU Consent Passport',
        'EU Consent Passport',
        'manage_options',
        'eu-consent-passport',
        'eucp_render_settings_page'
    );
});

add_action('admin_init', function (): void {
    register_setting(EUCP_OPTION_KEY, EUCP_OPTION_KEY, [
        'type'              => 'array',
        'sanitize_callback' => 'eucp_sanitize_settings',
    ]);
});

function eucp_sanitize_settings($input): array {
    $in = is_array($input) ? $input : [];
    $allowed_models = ['free', 'contextual-or-pay', 'consent-or-pay'];
    $model = isset($in['access_model']) && in_array($in['access_model'], $allowed_models, true)
        ? $in['access_model']
        : 'free';

    return [
        'enabled'                  => !empty($in['enabled']) ? 1 : 0,
        'policy_version'           => sanitize_text_field($in['policy_version'] ?? '2026-01'),
        'policy_url'               => esc_url_raw($in['policy_url'] ?? ''),
        'access_model'             => $model,
        'req_functional'           => !empty($in['req_functional']) ? 1 : 0,
        'req_analytics_first'      => !empty($in['req_analytics_first']) ? 1 : 0,
        'req_analytics_third'      => !empty($in['req_analytics_third']) ? 1 : 0,
        'req_marketing_contextual' => !empty($in['req_marketing_contextual']) ? 1 : 0,
        'req_marketing_personal'   => !empty($in['req_marketing_personal']) ? 1 : 0,
        'vendor_count'             => max(0, (int) ($in['vendor_count'] ?? 0)),
        'gcm_default_denied'       => !empty($in['gcm_default_denied']) ? 1 : 0,
        'enable_fallback_banner'   => !empty($in['enable_fallback_banner']) ? 1 : 0,
        'receipt_vault_url'        => esc_url_raw($in['receipt_vault_url'] ?? ''),
    ];
}

function eucp_render_settings_page(): void {
    if (!current_user_can('manage_options')) {
        return;
    }
    $s = eucp_get_settings();
    ?>
    <div class="wrap">
        <h1>EU Consent Passport v1.0</h1>
        <p>
            Declara de forma transparente las cookies de tu sitio para negociar el consentimiento en
            <strong>&lt;10 ms</strong> con visitantes que usen EU Consent Passport (actualizando
            Google Consent Mode v2 y WP Consent API automáticamente).
        </p>

        <form method="post" action="options.php">
            <?php settings_fields(EUCP_OPTION_KEY); ?>
            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row">Activar Pasaporte UE</th>
                    <td>
                        <label>
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[enabled]" value="1" <?php checked($s['enabled'], 1); ?> />
                            Habilitar negociación bilateral en este sitio
                        </label>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="eucp_access_model">Modelo de acceso</label></th>
                    <td>
                        <select id="eucp_access_model" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[access_model]">
                            <option value="free" <?php selected($s['access_model'], 'free'); ?>>Acceso libre (Web estándar / E-commerce / Blog)</option>
                            <option value="contextual-or-pay" <?php selected($s['access_model'], 'contextual-or-pay'); ?>>Publicidad contextual o suscripción (Tercera vía CEPD)</option>
                            <option value="consent-or-pay" <?php selected($s['access_model'], 'consent-or-pay'); ?>>Aceptar cookies o pagar (Prensa / Medios)</option>
                        </select>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="eucp_policy_version">Versión de política</label></th>
                    <td>
                        <input id="eucp_policy_version" type="text" class="regular-text" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[policy_version]" value="<?php echo esc_attr($s['policy_version']); ?>" />
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="eucp_policy_url">URL de política de cookies</label></th>
                    <td>
                        <input id="eucp_policy_url" type="url" class="regular-text" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[policy_url]" value="<?php echo esc_attr($s['policy_url']); ?>" />
                    </td>
                </tr>
                <tr>
                    <th scope="row">Propósitos solicitados</th>
                    <td>
                        <label style="display:block;margin-bottom:6px;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[req_functional]" value="1" <?php checked($s['req_functional'], 1); ?> />
                            Funcionalidad y preferencias (carrito, idioma)
                        </label>
                        <label style="display:block;margin-bottom:6px;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[req_analytics_first]" value="1" <?php checked($s['req_analytics_first'], 1); ?> />
                            Analítica propia / agregada (1st-party)
                        </label>
                        <label style="display:block;margin-bottom:6px;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[req_analytics_third]" value="1" <?php checked($s['req_analytics_third'], 1); ?> />
                            Analítica compartida con terceros
                        </label>
                        <label style="display:block;margin-bottom:6px;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[req_marketing_contextual]" value="1" <?php checked($s['req_marketing_contextual'], 1); ?> />
                            Publicidad contextual (sin perfilado entre sitios)
                        </label>
                        <label style="display:block;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[req_marketing_personal]" value="1" <?php checked($s['req_marketing_personal'], 1); ?> />
                            Publicidad personalizada
                        </label>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="eucp_vendor_count">Terceros declarados</label></th>
                    <td>
                        <input id="eucp_vendor_count" type="number" min="0" class="small-text" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[vendor_count]" value="<?php echo esc_attr((string) $s['vendor_count']); ?>" />
                        <p class="description">Número real de proveedores de terceros que reciben datos.</p>
                    </td>
                </tr>
                <tr>
                    <th scope="row">Integración y respaldo</th>
                    <td>
                        <label style="display:block;margin-bottom:6px;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[gcm_default_denied]" value="1" <?php checked($s['gcm_default_denied'], 1); ?> />
                            Inicializar Google Consent Mode v2 en <code>denied</code> por defecto (recomendado UE)
                        </label>
                        <label style="display:block;">
                            <input type="checkbox" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[enable_fallback_banner]" value="1" <?php checked($s['enable_fallback_banner'], 1); ?> />
                            Mostrar banner ligero de respaldo a visitantes sin Pasaporte (desactívalo si ya usas otro CMP)
                        </label>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="eucp_vault">Bóveda de Recibos RGPD (opcional)</label></th>
                    <td>
                        <input id="eucp_vault" type="url" class="regular-text" placeholder="https://api.passportcloud.eu/v1/receipts" name="<?php echo esc_attr(EUCP_OPTION_KEY); ?>[receipt_vault_url]" value="<?php echo esc_attr($s['receipt_vault_url']); ?>" />
                        <p class="description">URL externa (Passport Cloud) o deja vacío para no enviar recibos fuera del navegador.</p>
                    </td>
                </tr>
            </table>
            <?php submit_button('Guardar configuración'); ?>
        </form>
    </div>
    <?php
}
