"""Source connectors. Each implements the framework.Connector protocol."""

from __future__ import annotations

from ..framework import Connector
from .cz_csu_prices import CzCsuAvgPricesConnector
from .de_nrw_boris import DeNrwBorisConnector
from .global_bis_rppi import GlobalBisRppiConnector
from .hmlr_ppd import HmlrPricePaidConnector
from .jp_mlit_koji import MlitKojiConnector
from .molit_kr import MolitLandTradeConnector
from .tw_moi_land_stats import TwMoiLandStatsConnector
from .tw_taipei_land import TwTaipeiLandPriceConnector
from .co_bogota_values import BogotaValuesConnector
from .sg_hdb_resale import SingaporeHdbConnector
from .us_ct_sales import ConnecticutSalesConnector


def build_connector(source_code: str) -> Connector:
    """Factory: registry source code → connector instance."""
    if source_code == "uk-hmlr-ppd":
        return HmlrPricePaidConnector()
    if source_code == "kr-molit-land":
        return MolitLandTradeConnector.from_env()
    if source_code == "jp-mlit-koji":
        return MlitKojiConnector.from_env()
    if source_code == "de-nrw-boris":
        return DeNrwBorisConnector()
    if source_code == "tw-moi-land-stats":
        return TwMoiLandStatsConnector()
    if source_code == "tw-taipei-land-price":
        return TwTaipeiLandPriceConnector.from_env()
    if source_code == "global-bis-rppi":
        return GlobalBisRppiConnector()
    if source_code == "cz-csu-avg-prices":
        return CzCsuAvgPricesConnector()
    if source_code == "co-bogota-block-value":
        return BogotaValuesConnector()
    if source_code == "sg-hdb-resale":
        return SingaporeHdbConnector()
    if source_code == "us-ct-sales":
        return ConnecticutSalesConnector()
    raise KeyError(f"no connector implemented for source {source_code!r}")


__all__ = [
    "build_connector",
    "BogotaValuesConnector",
    "SingaporeHdbConnector",
    "ConnecticutSalesConnector",
    "CzCsuAvgPricesConnector",
    "DeNrwBorisConnector",
    "GlobalBisRppiConnector",
    "HmlrPricePaidConnector",
    "MlitKojiConnector",
    "MolitLandTradeConnector",
    "TwMoiLandStatsConnector",
    "TwTaipeiLandPriceConnector",
]
