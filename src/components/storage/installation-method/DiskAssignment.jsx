/*
 * Copyright (C) 2026 Boo15mario
 * SPDX-License-Identifier: LGPL-2.1-or-later
 */
import cockpit from "cockpit";

import React, { useContext, useEffect, useState } from "react";
import { FormGroup, FormSection } from "@patternfly/react-core/dist/esm/components/Form/index.js";
import { HelperText, HelperTextItem } from "@patternfly/react-core/dist/esm/components/HelperText/index.js";
import { MenuToggle } from "@patternfly/react-core/dist/esm/components/MenuToggle/index.js";
import { Select, SelectList, SelectOption } from "@patternfly/react-core/dist/esm/components/Select/index.js";
import { Title } from "@patternfly/react-core/dist/esm/components/Title/index.js";
import { Stack, StackItem } from "@patternfly/react-core/dist/esm/layouts/Stack/index.js";

import { setDiskAssignmentAction } from "../../../actions/storage-actions.js";

import { StorageContext } from "../../../contexts/Common.jsx";

import { useOriginalDevices } from "../../../hooks/Storage.jsx";

const _ = cockpit.gettext;

// Scenarios which create an automatic partitioning and can honor the
// disk assignments. The home reuse scenario reuses the existing /home
// device instead of creating it, and the manual scenarios do not use
// the automatic partitioning at all.
const DISK_ASSIGNMENT_SCENARIOS = ["erase-all", "use-free-space"];

const getDiskLabel = (devices, disk) => cockpit.format(
    _("$0 ($1)"),
    devices[disk]?.description.v,
    devices[disk]?.name.v
);

const DiskSelect = ({ devices, disks, id, label, onSelect, value }) => {
    const [isOpen, setIsOpen] = useState(false);

    const toggle = (
        <MenuToggle
          aria-label={label}
          isExpanded={isOpen}
          isFullWidth
          onClick={() => setIsOpen(!isOpen)}
        >
            {value ? getDiskLabel(devices, value) : _("Select a drive")}
        </MenuToggle>
    );

    return (
        <Select
          aria-label={label}
          id={id}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          onSelect={(event, disk) => {
              onSelect(disk);
              setIsOpen(false);
          }}
          selected={value}
          shouldFocusToggleOnSelect
          toggle={toggle}
        >
            <SelectList>
                {disks.map(disk => (
                    <SelectOption key={disk} value={disk}>
                        {getDiskLabel(devices, disk)}
                    </SelectOption>
                ))}
            </SelectList>
        </Select>
    );
};

/**
 * Access OS: when more than two drives are selected for an automatic
 * installation, ask which drive will host the system root (/) and
 * which will host /home. The backend creates a separate volume group
 * on each chosen drive and leaves the other selected drives unused.
 * Both drives must be chosen and must be different to continue.
 */
export const DiskAssignment = ({
    dispatch,
    idPrefix,
    isFirstScreen,
    setIsDiskAssignmentValid,
}) => {
    const { diskAssignment, diskSelection, storageScenarioId } = useContext(StorageContext);
    const devices = useOriginalDevices();
    const selectedDisks = diskSelection.selectedDisks;

    const isVisible = selectedDisks.length > 2 &&
        DISK_ASSIGNMENT_SCENARIOS.includes(storageScenarioId);
    const { homeDisk, rootDisk } = diskAssignment;
    const isSameDisk = !!rootDisk && rootDisk === homeDisk;
    const isValid = !isVisible || (!!rootDisk && !!homeDisk && !isSameDisk);

    // Drop assignments for drives which are not selected anymore
    useEffect(() => {
        if ((rootDisk && !selectedDisks.includes(rootDisk)) ||
            (homeDisk && !selectedDisks.includes(homeDisk))) {
            dispatch(setDiskAssignmentAction({
                homeDisk: selectedDisks.includes(homeDisk) ? homeDisk : "",
                rootDisk: selectedDisks.includes(rootDisk) ? rootDisk : "",
            }));
        }
    }, [dispatch, homeDisk, rootDisk, selectedDisks]);

    useEffect(() => {
        setIsDiskAssignmentValid(isValid);
    }, [isValid, setIsDiskAssignmentValid]);

    if (!isVisible) {
        return null;
    }

    const headingLevel = isFirstScreen ? "h3" : "h2";
    const rootLabel = _("Drive for the system root (/)");
    const homeLabel = _("Drive for home (/home)");

    return (
        <FormSection
          title={<Title headingLevel={headingLevel} id={idPrefix + "-disk-assignment-title"}>{_("Root and home drives")}</Title>}
        >
            <Stack hasGutter>
                <StackItem>
                    {_("You selected more than two drives. Choose which drive will hold the system root and which will hold home. Each of them gets its own volume group; the other selected drives will not be used.")}
                </StackItem>
                <StackItem>
                    <FormGroup label={rootLabel}>
                        <DiskSelect
                          devices={devices}
                          disks={selectedDisks}
                          id={idPrefix + "-root-disk-select"}
                          label={rootLabel}
                          onSelect={disk => dispatch(setDiskAssignmentAction({ ...diskAssignment, rootDisk: disk }))}
                          value={rootDisk}
                        />
                    </FormGroup>
                </StackItem>
                <StackItem>
                    <FormGroup label={homeLabel}>
                        <DiskSelect
                          devices={devices}
                          disks={selectedDisks}
                          id={idPrefix + "-home-disk-select"}
                          label={homeLabel}
                          onSelect={disk => dispatch(setDiskAssignmentAction({ ...diskAssignment, homeDisk: disk }))}
                          value={homeDisk}
                        />
                    </FormGroup>
                </StackItem>
                {isSameDisk && (
                    <StackItem>
                        <HelperText>
                            <HelperTextItem variant="error">
                                {_("The system root and home must be on different drives.")}
                            </HelperTextItem>
                        </HelperText>
                    </StackItem>
                )}
            </Stack>
        </FormSection>
    );
};
