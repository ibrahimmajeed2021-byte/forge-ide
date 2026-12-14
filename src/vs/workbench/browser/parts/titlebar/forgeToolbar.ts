/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IToolBarResponsiveBehaviorOptions } from '../../../../base/browser/ui/toolbar/toolbar.js';
import { IAction } from '../../../../base/common/actions.js';

/** Uses the lane's layout width so toolbar overflow measures in CSS pixels at every window zoom. */
export function forgeToolbarOverflow(
	lane: HTMLElement,
	overflowsLast: (action: IAction) => boolean,
	getActionMinWidth?: (action: IAction) => number | undefined,
): IToolBarResponsiveBehaviorOptions {
	return {
		enabled: true,
		kind: 'all',
		reserveMinWidth: false,
		observedElement: lane,
		getAvailableWidth: () => lane.clientWidth,
		overflowsLast,
		getActionMinWidth,
	};
}
