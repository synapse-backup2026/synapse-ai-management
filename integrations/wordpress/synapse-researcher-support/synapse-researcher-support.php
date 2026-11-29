<?php
/**
 * Plugin Name: SYNAPSE Researcher Support
 * Description: نمایش فرم پژوهشگران و ارسال مستقیم درخواست و پیوست به SYNAPSE.
 * Version: 1.1.0
 * Requires at least: 6.4
 * Requires PHP: 8.1
 * Author: Smart Cell and Tissue Research Institute
 */
defined('ABSPATH') || exit;
define('SSR_MAIN_FILE', __FILE__);

final class Synapse_Researcher_Support {
    private const API = 'https://visionofresearch.co/api/ticket-support/public';
    private const NS = 'synapse-support/v1';
    private const MAX_FILE = 8388608;
    private const UUID = '/\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/i';

    public static function boot(): void {
        add_shortcode('synapse_researcher_support', [self::class, 'shortcode']);
        add_action('rest_api_init', [self::class, 'routes']);
        add_action('wp_enqueue_scripts', [self::class, 'assets']);
        add_action('template_redirect', [self::class, 'serve_full_page'], 0);
        add_filter('elementor/widget/render_content', [self::class, 'support_button'], 10, 2);
    }

    public static function assets(): void {
        wp_register_style('synapse-support-font', plugins_url('assets/font.css', SSR_MAIN_FILE), [], '1.1.0');
        wp_register_script('synapse-support-form', plugins_url('assets/form.js', SSR_MAIN_FILE), [], '1.1.0', ['in_footer' => true]);
        $post = get_queried_object();
        if ($post instanceof WP_Post && has_shortcode($post->post_content, 'synapse_researcher_support')) {
            wp_enqueue_style('synapse-support-font');
        }
    }

    private static function origin(): string {
        $site = wp_parse_url(home_url('/'));
        if (!is_array($site) || ($site['scheme'] ?? '') !== 'https' || isset($site['port'])) {
            return '';
        }
        $host = strtolower($site['host'] ?? '');
        return in_array($host, ['synaptome.ir','www.synaptome.ir'], true) ? 'https://' . $host : '';
    }

    private static function secret(): string {
        return defined('SYNAPSE_SUPPORT_BRIDGE_TOKEN') ? (string) SYNAPSE_SUPPORT_BRIDGE_TOKEN : '';
    }

    private static function page_url(): string {
        return add_query_arg('synapse_support', 'researchers', home_url('/'));
    }

    private static function ready(): bool {
        return self::origin() !== '' && !is_wp_error(self::configured())
            && defined('SYNAPSE_SUPPORT_TURNSTILE_SITE_KEY') && (string) SYNAPSE_SUPPORT_TURNSTILE_SITE_KEY !== '';
    }

    public static function support_button(string $content, $widget): string {
        if (!self::ready() || !is_front_page() || $widget->get_name() !== 'button'
            || !in_array($widget->get_id(), ['68af8c33','cd02a7f'], true)
            || trim(wp_strip_all_tags((string) $widget->get_settings_for_display('text'))) !== 'ارتباط مستقیم با پشتیبانی') {
            return $content;
        }
        $tags = new WP_HTML_Tag_Processor($content);
        while ($tags->next_tag(['tag_name' => 'A', 'class_name' => 'elementor-button'])) {
            if ($tags->get_attribute('href') === '#support') {
                $tags->set_attribute('href', self::page_url());
                $tags->remove_attribute('target');
                break;
            }
        }
        return $tags->get_updated_html();
    }

    public static function serve_full_page(): void {
        if (!self::origin() || !is_front_page() || !in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET','HEAD'], true)
            || ($_GET['synapse_support'] ?? '') !== 'researchers') {
            return;
        }
        nocache_headers();
        status_header(self::ready() ? 200 : 503);
        if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
            require __DIR__ . '/templates/full-page.php';
        }
        exit;
    }

    public static function shortcode(): string {
        $site_key = defined('SYNAPSE_SUPPORT_TURNSTILE_SITE_KEY') ? (string) SYNAPSE_SUPPORT_TURNSTILE_SITE_KEY : '';
        if (!self::ready()) {
            return '<p dir="rtl" role="status">سامانهٔ ثبت تیکت هنوز آمادهٔ استفاده نیست.</p>';
        }
        wp_enqueue_style('synapse-support-font');
        wp_enqueue_script('synapse-support-form');
        ob_start();
        ?>
        <div dir="rtl" lang="fa" data-synapse-support
            data-site-key="<?= esc_attr($site_key) ?>"
            data-catalog="<?= esc_url(rest_url(self::NS . '/catalog')) ?>"
            data-submit="<?= esc_url(rest_url(self::NS . '/ticket')) ?>"
            data-files="<?= esc_url(rest_url(self::NS . '/attachment')) ?>">
            <template>
                <link rel="stylesheet" href="<?= esc_url(plugins_url('assets/form.css', SSR_MAIN_FILE)) ?>">
                <?php require __DIR__ . '/templates/form.php'; ?>
            </template>
            <noscript><p>برای ثبت تیکت، جاوااسکریپت را فعال کنید.</p></noscript>
        </div>
        <?php
        return (string) ob_get_clean();
    }

    public static function routes(): void {
        register_rest_route(self::NS, '/catalog', [
            'methods' => 'GET',
            'callback' => static fn() => self::send('GET', '', '', '', 10),
            'permission_callback' => [self::class, 'configured'],
        ]);
        foreach (['ticket' => 'ticket', 'attachment' => 'attachment'] as $route => $callback) {
            register_rest_route(self::NS, '/' . $route, [
                'methods' => 'POST',
                'callback' => [self::class, $callback],
                'permission_callback' => [self::class, 'same_origin'],
            ]);
        }
    }

    public static function configured() {
        return self::origin() && preg_match('/\A[a-f0-9]{64}\z/', self::secret())
            ? true : self::failure('اتصال ثبت تیکت آماده نیست.', 503);
    }

    public static function same_origin(WP_REST_Request $request) {
        $configured = self::configured();
        if (is_wp_error($configured)) {
            return $configured;
        }
        return $request->get_header('origin') === self::origin()
            ? true : self::failure('مبدأ ارسال درخواست معتبر نیست.', 403);
    }

    public static function ticket(WP_REST_Request $request) {
        if (!$request->is_json_content_type() || strlen($request->get_body()) > 131072) {
            return self::failure('اندازه یا فرمت درخواست معتبر نیست.', 413);
        }
        $body = $request->get_json_params();
        $fields = [
            'group' => 32, 'category' => 60, 'topic' => 240,
            'description' => 16000, 'clientName' => 160, 'phone' => 80,
            'email' => 200, 'reference' => 160, 'organization' => 240,
            'requestKey' => 36, 'turnstileToken' => 2048,
        ];
        $payload = [];
        foreach ($fields as $name => $limit) {
            $value = $body[$name] ?? null;
            if (!is_string($value) || strlen($value) > 4 * $limit) {
                return self::failure('اطلاعات درخواست معتبر نیست.', 400);
            }
            $payload[$name] = $value;
        }
        if (!preg_match(self::UUID, $payload['requestKey']) || trim($payload['description']) === ''
            || $payload['turnstileToken'] === '' || strlen($payload['turnstileToken']) > 2048) {
            return self::failure('اطلاعات درخواست یا بررسی امنیتی کامل نیست.', 400);
        }
        $json = wp_json_encode($payload, JSON_UNESCAPED_UNICODE);
        return is_string($json) ? self::send('POST', '', $json, 'application/json', 25)
            : self::failure('قالب اطلاعات معتبر نیست.', 400);
    }

    public static function attachment(WP_REST_Request $request) {
        $id = $request->get_body_params()['ticket_id'] ?? null;
        $key = $request->get_body_params()['upload_key'] ?? null;
        $files = $request->get_file_params();
        $file = $files['file'] ?? null;
        if (!is_string($id) || !is_string($key) || !preg_match(self::UUID, $id) || !preg_match(self::UUID, $key)) {
            return self::failure('شناسه تیکت یا فایل معتبر نیست.', 400);
        }
        if (count($files) !== 1 || !is_array($file) || ($file['error'] ?? null) !== UPLOAD_ERR_OK
            || !is_string($file['tmp_name'] ?? null) || !is_uploaded_file($file['tmp_name'])
            || !is_string($file['name'] ?? null) || ($file['size'] ?? 0) < 1 || $file['size'] > self::MAX_FILE) {
            return self::failure('فایل سالم و غیرخالی تا ۸ مگابایت انتخاب کنید.', 413);
        }
        $name = preg_replace('/[\x00-\x1f\x7f"]/u', '_', str_replace(['/', chr(92)], '_', $file['name']));
        if (!is_string($name) || !preg_match('/\.(pdf|docx?|png|jpe?g)\z/i', $name)
            || strlen($name) > 480) {
            return self::failure('فرمت یا نام فایل معتبر نیست.', 415);
        }
        $bytes = file_get_contents($file['tmp_name'], false, null, 0, self::MAX_FILE + 1);
        if (!is_string($bytes) || strlen($bytes) !== (int) $file['size']) {
            return self::failure('خواندن پیوست ممکن نشد.', 400);
        }
        $boundary = 'Synapse' . bin2hex(random_bytes(18));
        $body = "--$boundary\r\nContent-Disposition: form-data; name=\"ticket_id\"\r\n\r\n$id\r\n"
              . "--$boundary\r\nContent-Disposition: form-data; name=\"upload_key\"\r\n\r\n$key\r\n"
              . "--$boundary\r\nContent-Disposition: form-data; name=\"file\"; filename=\"$name\"\r\n"
              . "Content-Type: application/octet-stream\r\n\r\n$bytes\r\n--$boundary--\r\n";
        return self::send('POST', '/files', $body, 'multipart/form-data; boundary=' . $boundary, 40, $id);
    }

    private static function failure(string $message, int $status): WP_Error {
        return new WP_Error('synapse_support_request', $message, ['status' => $status]);
    }

    private static function send(string $method, string $path, string $body, string $content_type, int $timeout, string $ticket_id = '') {
        $headers = [
            'Accept' => 'application/json',
            'Origin' => self::origin(),
            'X-Synapse-Bridge' => self::secret(),
        ];
        if ($content_type) {
            $headers['Content-Type'] = $content_type;
        }
        if ($ticket_id) {
            $headers['X-Support-Tracking-Code'] = $ticket_id;
        }
        $args = [
            'method' => $method, 'headers' => $headers, 'timeout' => $timeout,
            'redirection' => 0, 'sslverify' => true, 'limit_response_size' => 131072,
        ];
        if ($method === 'POST') {
            $args['body'] = $body;
        }
        $response = wp_safe_remote_request(self::API . $path, $args);
        if (is_wp_error($response)) {
            return self::failure('ارتباط با SYNAPSE برقرار نشد. دوباره تلاش کنید.', 502);
        }
        $status = wp_remote_retrieve_response_code($response);
        $data = json_decode(wp_remote_retrieve_body($response), true);
        if (!is_array($data) || $status < 200 || $status > 599 || ($status >= 300 && $status < 400)) {
            return self::failure('پاسخ SYNAPSE معتبر نبود.', 502);
        }
        if ($status >= 400) {
            $data = ['error' => is_string($data['error'] ?? null) ? $data['error'] : 'انجام درخواست ممکن نشد.'];
        } elseif ($method === 'GET') {
            $data = ['categories' => $data['categories'] ?? []];
        } elseif ($path === '') {
            $data = ['ok' => $data['ok'] ?? false, 'id' => $data['id'] ?? '', 'trackingCode' => $data['trackingCode'] ?? ''];
        } else {
            $data = ['ok' => $data['ok'] ?? false];
        }
        return new WP_REST_Response($data, $status, ['Cache-Control' => 'no-store']);
    }
}

Synapse_Researcher_Support::boot();
