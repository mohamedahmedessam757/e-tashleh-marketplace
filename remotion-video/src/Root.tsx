import React from "react";
import { Composition } from "remotion";
import "./index.css";
import { AccountRecovery } from "./AccountRecovery";
import {
  FPS as RECOVERY_FPS,
  HEIGHT as RECOVERY_HEIGHT,
  TOTAL_FRAMES as RECOVERY_FRAMES,
  WIDTH as RECOVERY_WIDTH,
} from "./AccountRecovery/timeline";
import { AccountLoyalty } from "./AccountLoyalty";
import {
  FPS as LOY_FPS,
  HEIGHT as LOY_HEIGHT,
  TOTAL_FRAMES as LOY_FRAMES,
  WIDTH as LOY_WIDTH,
} from "./AccountLoyalty/timeline";
import { OrderGuarantee } from "./OrderGuarantee";
import {
  FPS as GAR_FPS,
  HEIGHT as GAR_HEIGHT,
  TOTAL_FRAMES as GAR_FRAMES,
  WIDTH as GAR_WIDTH,
} from "./OrderGuarantee/timeline";
import { OrderJourney } from "./OrderJourney";
import {
  FPS as OJ_FPS,
  HEIGHT as OJ_HEIGHT,
  TOTAL_FRAMES as OJ_FRAMES,
  WIDTH as OJ_WIDTH,
} from "./OrderJourney/timeline";
import { MatchingJourney } from "./MatchingJourney";
import {
  FPS as MATCH_FPS,
  HEIGHT as MATCH_HEIGHT,
  TOTAL_FRAMES as MATCH_FRAMES,
  WIDTH as MATCH_WIDTH,
} from "./MatchingJourney/timeline";
import { BulkOrderJourney } from "./BulkOrderJourney";
import {
  FPS as BULK_FPS,
  HEIGHT as BULK_HEIGHT,
  TOTAL_FRAMES as BULK_FRAMES,
  WIDTH as BULK_WIDTH,
} from "./BulkOrderJourney/timeline";
import { ShippingJourney } from "./ShippingJourney";
import {
  FPS as SHIP_FPS,
  HEIGHT as SHIP_HEIGHT,
  TOTAL_FRAMES as SHIP_FRAMES,
  WIDTH as SHIP_WIDTH,
} from "./ShippingJourney/timeline";
import { ReturnsJourney } from "./ReturnsJourney";
import {
  FPS as RET_FPS,
  HEIGHT as RET_HEIGHT,
  TOTAL_FRAMES as RET_FRAMES,
  WIDTH as RET_WIDTH,
} from "./ReturnsJourney/timeline";
import { AccountReferrals } from "./AccountReferrals";
import {
  FPS as REF_FPS,
  HEIGHT as REF_HEIGHT,
  TOTAL_FRAMES as REF_FRAMES,
  WIDTH as REF_WIDTH,
} from "./AccountReferrals/timeline";
import { CustomerJourney } from "./CustomerJourney";
import {
  FPS as JOURNEY_FPS,
  HEIGHT as JOURNEY_HEIGHT,
  TOTAL_FRAMES as JOURNEY_FRAMES,
  WIDTH as JOURNEY_WIDTH,
} from "./CustomerJourney/timeline";
import { CustomerRegistration } from "./CustomerRegistration";
import {
  FPS as CUST_FPS,
  HEIGHT as CUST_HEIGHT,
  TOTAL_FRAMES as CUST_FRAMES,
  WIDTH as CUST_WIDTH,
} from "./CustomerRegistration/timeline";
import { MerchantRegistration } from "./MerchantRegistration";
import {
  FPS,
  HEIGHT,
  TOTAL_FRAMES,
  WIDTH,
} from "./MerchantRegistration/timeline";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CustomerJourney"
        component={CustomerJourney}
        durationInFrames={JOURNEY_FRAMES}
        fps={JOURNEY_FPS}
        width={JOURNEY_WIDTH}
        height={JOURNEY_HEIGHT}
      />
      <Composition
        id="CustomerRegistration"
        component={CustomerRegistration}
        durationInFrames={CUST_FRAMES}
        fps={CUST_FPS}
        width={CUST_WIDTH}
        height={CUST_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="MerchantRegistration"
        component={MerchantRegistration}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="AccountRecovery"
        component={AccountRecovery}
        durationInFrames={RECOVERY_FRAMES}
        fps={RECOVERY_FPS}
        width={RECOVERY_WIDTH}
        height={RECOVERY_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="AccountReferrals"
        component={AccountReferrals}
        durationInFrames={REF_FRAMES}
        fps={REF_FPS}
        width={REF_WIDTH}
        height={REF_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="AccountLoyalty"
        component={AccountLoyalty}
        durationInFrames={LOY_FRAMES}
        fps={LOY_FPS}
        width={LOY_WIDTH}
        height={LOY_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="OrderGuarantee"
        component={OrderGuarantee}
        durationInFrames={GAR_FRAMES}
        fps={GAR_FPS}
        width={GAR_WIDTH}
        height={GAR_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="OrderJourney"
        component={OrderJourney}
        durationInFrames={OJ_FRAMES}
        fps={OJ_FPS}
        width={OJ_WIDTH}
        height={OJ_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="MatchingJourney"
        component={MatchingJourney}
        durationInFrames={MATCH_FRAMES}
        fps={MATCH_FPS}
        width={MATCH_WIDTH}
        height={MATCH_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="BulkOrderJourney"
        component={BulkOrderJourney}
        durationInFrames={BULK_FRAMES}
        fps={BULK_FPS}
        width={BULK_WIDTH}
        height={BULK_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="ShippingJourney"
        component={ShippingJourney}
        durationInFrames={SHIP_FRAMES}
        fps={SHIP_FPS}
        width={SHIP_WIDTH}
        height={SHIP_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
      <Composition
        id="ReturnsJourney"
        component={ReturnsJourney}
        durationInFrames={RET_FRAMES}
        fps={RET_FPS}
        width={RET_WIDTH}
        height={RET_HEIGHT}
        defaultProps={{ showCaptions: true }}
      />
    </>
  );
};
