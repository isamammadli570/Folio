import {useEffect} from "react";
import {useNavigate} from "react-router";
import {useQueryClient} from "@tanstack/react-query";
import {toast} from "sonner";
import {subscribeToNewOrders} from "@/api/admin.api";
import {QUERY_KEYS} from "@/constants/other";
import {ROUTES} from "@/constants/routes";
import {formatPrice} from "@/helpers/format";
import {useLanguage} from "@/hooks/useLanguage";
import i18n from "@/i18n";

/** While the admin panel is open, new orders arrive live: a toast names the order and the lists and dashboard refresh. */
export const useOrderFeed = (enabled: boolean) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const {language} = useLanguage();

    useEffect(() => {
        if (!enabled) return;
        return subscribeToNewOrders((order) => {
            void queryClient.invalidateQueries({queryKey: [QUERY_KEYS.ADMIN_ORDERS]});
            void queryClient.invalidateQueries({queryKey: [QUERY_KEYS.ADMIN_CUSTOMERS]});
            toast.success(i18n.t("admin:orders.incoming", {number: order.number, name: order.firstName, total: formatPrice(order.total, language)}), {
                action: {label: i18n.t("admin:orders.open"), onClick: () => navigate(ROUTES.ADMIN_ORDERS)},
            });
        });
    }, [enabled, queryClient, navigate, language]);
};
