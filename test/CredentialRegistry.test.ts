import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

// Helper matching the project's SHA-256 convention (bytes32 from UTF-8 label).
const h = (label: string) => ethers.sha256(ethers.toUtf8Bytes(label));

// Status enum indices defined by ICredentialRegistry.
const Status = {
  NotFound: 0n,
  Valid: 1n,
  Revoked: 2n,
  Expired: 3n,
};

describe("CredentialRegistry", function () {
  // Deploys a fresh registry and registers two demo issuers before each test snapshot.
  async function deployFixture() {
    const [admin, issuer1, issuer2, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CredentialRegistry");
    const registry = await Factory.deploy();
    await registry.waitForDeployment();

    await registry.connect(admin).addIssuer(issuer1.address, "Université d'Alger 1");
    await registry.connect(admin).addIssuer(issuer2.address, "USTHB");

    const ISSUER_ROLE = await registry.ISSUER_ROLE();
    const DEFAULT_ADMIN_ROLE = await registry.DEFAULT_ADMIN_ROLE();

    return {
      registry,
      admin,
      issuer1,
      issuer2,
      outsider,
      ISSUER_ROLE,
      DEFAULT_ADMIN_ROLE,
    };
  }

  describe("Access control", function () {
    it("1. outsider cannot issueCredential", async function () {
      const { registry, outsider, ISSUER_ROLE } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(outsider)
          .issueCredential(h("doc-1"), 0, 0, ethers.ZeroHash, "BSc Diploma")
      )
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(outsider.address, ISSUER_ROLE);
    });

    it("2. admin without ISSUER_ROLE cannot issueCredential", async function () {
      const { registry, admin, ISSUER_ROLE } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(admin)
          .issueCredential(h("doc-2"), 0, 0, ethers.ZeroHash, "BSc Diploma")
      )
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(admin.address, ISSUER_ROLE);
    });

    it("3. non-admin cannot addIssuer or removeIssuer", async function () {
      const { registry, issuer1, outsider, DEFAULT_ADMIN_ROLE } = await loadFixture(
        deployFixture
      );

      await expect(
        registry.connect(outsider).addIssuer(outsider.address, "Fake Uni")
      )
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(outsider.address, DEFAULT_ADMIN_ROLE);

      await expect(registry.connect(issuer1).removeIssuer(issuer1.address))
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(issuer1.address, DEFAULT_ADMIN_ROLE);
    });

    it("4. outsider cannot issueBatch", async function () {
      const { registry, outsider, ISSUER_ROLE } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(outsider)
          .issueBatch([h("batch-1")], [0], [0], [ethers.ZeroHash], ["Course"])
      )
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(outsider.address, ISSUER_ROLE);
    });
  });

  describe("Issuing", function () {
    it("5. issue succeeds with sender as issuer, block timestamp, serial 1, and CredentialIssued event", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("cred-1");
      const holderRef = h("matricule-2026-salt");

      const tx = await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, holderRef, "Licence Informatique");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      await expect(tx)
        .to.emit(registry, "CredentialIssued")
        .withArgs(docHash, 1, issuer1.address, holderRef);

      const [status, cred, issuerName] = await registry.verify(docHash);
      expect(status).to.equal(Status.Valid);
      expect(cred.issuer).to.equal(issuer1.address);
      expect(cred.issuedAt).to.equal(block!.timestamp);
      expect(cred.serial).to.equal(1);
      expect(cred.revokedAt).to.equal(0);
      expect(cred.expiresAt).to.equal(0);
      expect(cred.credType).to.equal(0);
      expect(cred.holderRef).to.equal(holderRef);
      expect(cred.title).to.equal("Licence Informatique");
      expect(issuerName).to.equal("Université d'Alger 1");
    });

    it("6. serials increment 1, 2, 3 and verifyBySerial resolves each", async function () {
      const { registry, issuer1, issuer2 } = await loadFixture(deployFixture);

      await registry
        .connect(issuer1)
        .issueCredential(h("s-1"), 0, 0, ethers.ZeroHash, "First");
      await registry
        .connect(issuer2)
        .issueCredential(h("s-2"), 1, 0, ethers.ZeroHash, "Second");
      await registry
        .connect(issuer1)
        .issueCredential(h("s-3"), 2, 0, ethers.ZeroHash, "Third");

      const [st1, c1, name1] = await registry.verifyBySerial(1);
      const [st2, c2, name2] = await registry.verifyBySerial(2);
      const [st3, c3, name3] = await registry.verifyBySerial(3);

      expect(st1).to.equal(Status.Valid);
      expect(c1.serial).to.equal(1);
      expect(c1.title).to.equal("First");
      expect(name1).to.equal("Université d'Alger 1");

      expect(st2).to.equal(Status.Valid);
      expect(c2.serial).to.equal(2);
      expect(c2.title).to.equal("Second");
      expect(name2).to.equal("USTHB");

      expect(st3).to.equal(Status.Valid);
      expect(c3.serial).to.equal(3);
      expect(c3.title).to.equal("Third");
      expect(name3).to.equal("Université d'Alger 1");
    });

    it("7. duplicate docHash reverts DuplicateHash (also across different issuers)", async function () {
      const { registry, issuer1, issuer2 } = await loadFixture(deployFixture);
      const docHash = h("dup-doc");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Original");

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Duplicate Same Issuer")
      ).to.be.revertedWithCustomError(registry, "DuplicateHash");

      await expect(
        registry
          .connect(issuer2)
          .issueCredential(docHash, 1, 0, ethers.ZeroHash, "Duplicate Other Issuer")
      ).to.be.revertedWithCustomError(registry, "DuplicateHash");
    });

    it("8. zero hash reverts ZeroHash", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(ethers.ZeroHash, 0, 0, ethers.ZeroHash, "Zero")
      ).to.be.revertedWithCustomError(registry, "ZeroHash");
    });

    it("9. credType 4 reverts InvalidType; credType 3 is accepted", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("bad-type"), 4, 0, ethers.ZeroHash, "Invalid")
      ).to.be.revertedWithCustomError(registry, "InvalidType");

      await registry
        .connect(issuer1)
        .issueCredential(h("ok-type-3"), 3, 0, ethers.ZeroHash, "Final Year Project");
      const [status, cred] = await registry.verify(h("ok-type-3"));
      expect(status).to.equal(Status.Valid);
      expect(cred.credType).to.equal(3);
    });

    it("10. expiresAt in the past reverts ExpiryInPast; expiresAt == 0 is accepted", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const now = await time.latest();

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("past-exp"), 0, now - 10, ethers.ZeroHash, "Expired")
      ).to.be.revertedWithCustomError(registry, "ExpiryInPast");

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("now-exp"), 0, now, ethers.ZeroHash, "Exact Now")
      ).to.be.revertedWithCustomError(registry, "ExpiryInPast");

      await registry
        .connect(issuer1)
        .issueCredential(h("no-exp"), 0, 0, ethers.ZeroHash, "Permanent");
      const [status] = await registry.verify(h("no-exp"));
      expect(status).to.equal(Status.Valid);
    });

    it("11. title of 65 bytes reverts TitleTooLong; 64 bytes is accepted", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const title64 = "a".repeat(64);
      const title65 = "a".repeat(65);

      await registry
        .connect(issuer1)
        .issueCredential(h("t-64"), 0, 0, ethers.ZeroHash, title64);
      const [status, cred] = await registry.verify(h("t-64"));
      expect(status).to.equal(Status.Valid);
      expect(cred.title).to.equal(title64);

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("t-65"), 0, 0, ethers.ZeroHash, title65)
      ).to.be.revertedWithCustomError(registry, "TitleTooLong");
    });

    it("12. Arabic title: short Arabic under 64 bytes accepted; under 64 chars but over 64 bytes reverts", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      // 12 chars, 23 UTF-8 bytes (< 64 bytes).
      const shortArabic = "شهادة جامعية";
      expect(shortArabic.length).to.be.lessThan(64);
      expect(ethers.toUtf8Bytes(shortArabic).length).to.be.lessThan(64);

      await registry
        .connect(issuer1)
        .issueCredential(h("ar-ok"), 0, 0, ethers.ZeroHash, shortArabic);
      const [status, cred] = await registry.verify(h("ar-ok"));
      expect(status).to.equal(Status.Valid);
      expect(cred.title).to.equal(shortArabic);

      // 33 Arabic letters = 33 UTF-16 chars (< 64 chars) but 66 UTF-8 bytes (> 64 bytes).
      const longArabicBytes = "أ".repeat(33);
      expect(longArabicBytes.length).to.equal(33);
      expect(ethers.toUtf8Bytes(longArabicBytes).length).to.equal(66);

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("ar-too-long"), 0, 0, ethers.ZeroHash, longArabicBytes)
      ).to.be.revertedWithCustomError(registry, "TitleTooLong");
    });

    it("13. getByHolderRef returns the right hashes; holderRef 0 is not indexed", async function () {
      const { registry, issuer1, issuer2 } = await loadFixture(deployFixture);
      const holderA = h("holder-A-salt");
      const holderB = h("holder-B-salt");

      await registry
        .connect(issuer1)
        .issueCredential(h("a-1"), 0, 0, holderA, "Course A1");
      await registry
        .connect(issuer2)
        .issueCredential(h("a-2"), 1, 0, holderA, "Award A2");
      await registry
        .connect(issuer1)
        .issueCredential(h("b-1"), 2, 0, holderB, "Internship B1");
      await registry
        .connect(issuer1)
        .issueCredential(h("no-holder"), 3, 0, ethers.ZeroHash, "Unindexed");

      expect(await registry.getByHolderRef(holderA)).to.deep.equal([
        h("a-1"),
        h("a-2"),
      ]);
      expect(await registry.getByHolderRef(holderB)).to.deep.equal([h("b-1")]);
      expect(await registry.getByHolderRef(ethers.ZeroHash)).to.deep.equal([]);
    });
  });

  describe("Verify", function () {
    it("14. valid credential returns Valid with correct issuer name and fields", async function () {
      const { registry, issuer2 } = await loadFixture(deployFixture);
      const now = await time.latest();
      const expiresAt = now + 3600;
      const docHash = h("valid-doc");
      const holderRef = h("student-123");

      await registry
        .connect(issuer2)
        .issueCredential(docHash, 2, expiresAt, holderRef, "Summer Internship");

      const [status, cred, issuerName] = await registry.verify(docHash);
      expect(status).to.equal(Status.Valid);
      expect(cred.issuer).to.equal(issuer2.address);
      expect(cred.credType).to.equal(2);
      expect(cred.expiresAt).to.equal(expiresAt);
      expect(cred.holderRef).to.equal(holderRef);
      expect(cred.title).to.equal("Summer Internship");
      expect(cred.revokedAt).to.equal(0);
      expect(cred.serial).to.equal(1);
      expect(issuerName).to.equal("USTHB");
    });

    it("15. unknown hash returns NotFound with empty fields", async function () {
      const { registry } = await loadFixture(deployFixture);

      const [status, cred, issuerName] = await registry.verify(h("does-not-exist"));
      expect(status).to.equal(Status.NotFound);
      expect(cred.issuer).to.equal(ethers.ZeroAddress);
      expect(cred.issuedAt).to.equal(0);
      expect(cred.serial).to.equal(0);
      expect(cred.title).to.equal("");
      expect(issuerName).to.equal("");
    });

    it("16. unknown serial returns NotFound", async function () {
      const { registry } = await loadFixture(deployFixture);

      const [status0, cred0, name0] = await registry.verifyBySerial(0);
      expect(status0).to.equal(Status.NotFound);
      expect(cred0.issuedAt).to.equal(0);
      expect(name0).to.equal("");

      const [status999, cred999, name999] = await registry.verifyBySerial(999);
      expect(status999).to.equal(Status.NotFound);
      expect(cred999.issuedAt).to.equal(0);
      expect(name999).to.equal("");
    });

    it("17. expiry boundary: 1s before expiresAt is Valid; exactly at expiresAt is Expired", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const now = await time.latest();
      const expiresAt = now + 1000;
      const docHash = h("expiring-doc");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 1, expiresAt, ethers.ZeroHash, "1-Year Award");

      await time.increaseTo(expiresAt - 1);
      const [statusBefore] = await registry.verify(docHash);
      expect(statusBefore).to.equal(Status.Valid);

      await time.increaseTo(expiresAt);
      const [statusAt] = await registry.verify(docHash);
      expect(statusAt).to.equal(Status.Expired);
    });
  });

  describe("Revocation", function () {
    it("18. issuer revokes own credential -> Revoked and event carries reason", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("rev-own");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Mistake");

      await expect(
        registry.connect(issuer1).revokeCredential(docHash, "Issued by mistake")
      )
        .to.emit(registry, "CredentialRevoked")
        .withArgs(docHash, issuer1.address, "Issued by mistake");

      const [status, cred] = await registry.verify(docHash);
      expect(status).to.equal(Status.Revoked);
      expect(cred.revokedAt).to.be.greaterThan(0);
    });

    it("19. issuer2 cannot revoke issuer1's credential", async function () {
      const { registry, issuer1, issuer2, outsider } = await loadFixture(deployFixture);
      const docHash = h("rev-other");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Issuer 1 Doc");

      await expect(
        registry.connect(issuer2).revokeCredential(docHash, "Unauthorized")
      ).to.be.revertedWithCustomError(registry, "NotAuthorizedToRevoke");

      await expect(
        registry.connect(outsider).revokeCredential(docHash, "Unauthorized")
      ).to.be.revertedWithCustomError(registry, "NotAuthorizedToRevoke");
    });

    it("20. admin can revoke any credential", async function () {
      const { registry, admin, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("rev-admin");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Admin Override");

      await expect(
        registry.connect(admin).revokeCredential(docHash, "Administrative revocation")
      )
        .to.emit(registry, "CredentialRevoked")
        .withArgs(docHash, admin.address, "Administrative revocation");

      const [status] = await registry.verify(docHash);
      expect(status).to.equal(Status.Revoked);
    });

    it("21. revoking twice reverts AlreadyRevoked; revoking unknown hash reverts CredentialNotFound", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("rev-twice");

      await expect(
        registry.connect(issuer1).revokeCredential(h("missing"), "No such cred")
      ).to.be.revertedWithCustomError(registry, "CredentialNotFound");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Once");
      await registry.connect(issuer1).revokeCredential(docHash, "First revoke");

      await expect(
        registry.connect(issuer1).revokeCredential(docHash, "Second revoke")
      ).to.be.revertedWithCustomError(registry, "AlreadyRevoked");
    });

    it("22. Revoked takes priority over Expired", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const now = await time.latest();
      const expiresAt = now + 100;
      const docHash = h("rev-and-exp");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, expiresAt, ethers.ZeroHash, "Both");

      await time.increaseTo(expiresAt + 10);
      expect((await registry.verify(docHash))[0]).to.equal(Status.Expired);

      await registry.connect(issuer1).revokeCredential(docHash, "Revoked after expiry");
      expect((await registry.verify(docHash))[0]).to.equal(Status.Revoked);
    });
  });

  describe("Issuer management", function () {
    it("23. removed issuer cannot issue", async function () {
      const { registry, admin, issuer1, ISSUER_ROLE } = await loadFixture(deployFixture);

      await registry.connect(admin).removeIssuer(issuer1.address);

      await expect(
        registry
          .connect(issuer1)
          .issueCredential(h("after-remove"), 0, 0, ethers.ZeroHash, "Blocked")
      )
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(issuer1.address, ISSUER_ROLE);
    });

    it("24. credentials of a removed issuer still verify as Valid with the issuer name", async function () {
      const { registry, admin, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("before-remove");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Legacy Degree");
      await registry.connect(admin).removeIssuer(issuer1.address);

      const [status, , issuerName] = await registry.verify(docHash);
      expect(status).to.equal(Status.Valid);
      expect(issuerName).to.equal("Université d'Alger 1");
      expect(await registry.issuerNames(issuer1.address)).to.equal(
        "Université d'Alger 1"
      );
    });

    it("25. removed issuer cannot revoke their old credentials, but admin can", async function () {
      const { registry, admin, issuer1 } = await loadFixture(deployFixture);
      const docHash = h("removed-issuer-rev");

      await registry
        .connect(issuer1)
        .issueCredential(docHash, 0, 0, ethers.ZeroHash, "Old Cred");
      await registry.connect(admin).removeIssuer(issuer1.address);

      await expect(
        registry.connect(issuer1).revokeCredential(docHash, "No longer issuer")
      ).to.be.revertedWithCustomError(registry, "NotAuthorizedToRevoke");

      await registry.connect(admin).revokeCredential(docHash, "Admin cleanup");
      expect((await registry.verify(docHash))[0]).to.equal(Status.Revoked);
    });

    it("26. addIssuer with zero address reverts ZeroAddress; empty name reverts EmptyName; re-adding updates name", async function () {
      const { registry, admin, issuer1 } = await loadFixture(deployFixture);

      await expect(
        registry.connect(admin).addIssuer(ethers.ZeroAddress, "Nobody")
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");

      await expect(
        registry.connect(admin).addIssuer(issuer1.address, "")
      ).to.be.revertedWithCustomError(registry, "EmptyName");

      await registry.connect(admin).addIssuer(issuer1.address, "Algiers University 1");
      expect(await registry.issuerNames(issuer1.address)).to.equal(
        "Algiers University 1"
      );
    });

    it("27. addIssuer and removeIssuer emit IssuerAdded and IssuerRemoved", async function () {
      const { registry, admin, outsider } = await loadFixture(deployFixture);

      await expect(registry.connect(admin).addIssuer(outsider.address, "ENP"))
        .to.emit(registry, "IssuerAdded")
        .withArgs(outsider.address, "ENP");

      await expect(registry.connect(admin).removeIssuer(outsider.address))
        .to.emit(registry, "IssuerRemoved")
        .withArgs(outsider.address);
    });
  });

  describe("Batch", function () {
    it("28. batch of 3 issues 3 credentials with consecutive serials and returns firstSerial", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      // Issue one first so firstSerial in the batch starts at 2.
      await registry
        .connect(issuer1)
        .issueCredential(h("pre-batch"), 0, 0, ethers.ZeroHash, "Pre");

      const hashes = [h("b-1"), h("b-2"), h("b-3")];
      const types = [0, 1, 2];
      const expiries = [0, 0, 0];
      const holders = [h("hb-1"), ethers.ZeroHash, h("hb-3")];
      const titles = ["Batch 1", "Batch 2", "Batch 3"];

      const returnedFirst = await registry
        .connect(issuer1)
        .issueBatch.staticCall(hashes, types, expiries, holders, titles);
      expect(returnedFirst).to.equal(2);

      await registry
        .connect(issuer1)
        .issueBatch(hashes, types, expiries, holders, titles);

      for (let i = 0; i < 3; i++) {
        const [status, cred] = await registry.verifyBySerial(2 + i);
        expect(status).to.equal(Status.Valid);
        expect(cred.serial).to.equal(2 + i);
        expect(cred.title).to.equal(titles[i]);
      }
    });

    it("29. batch of 51 reverts BatchTooLarge; batch of 50 succeeds", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      const makeBatch = (count: number, prefix: string) => ({
        hashes: Array.from({ length: count }, (_, i) => h(`${prefix}-${i}`)),
        types: Array(count).fill(0),
        expiries: Array(count).fill(0),
        holders: Array(count).fill(ethers.ZeroHash),
        titles: Array.from({ length: count }, (_, i) => `Cred ${i}`),
      });

      const tooLarge = makeBatch(51, "over");
      await expect(
        registry
          .connect(issuer1)
          .issueBatch(
            tooLarge.hashes,
            tooLarge.types,
            tooLarge.expiries,
            tooLarge.holders,
            tooLarge.titles
          )
      ).to.be.revertedWithCustomError(registry, "BatchTooLarge");

      const maxOk = makeBatch(50, "max");
      await registry
        .connect(issuer1)
        .issueBatch(
          maxOk.hashes,
          maxOk.types,
          maxOk.expiries,
          maxOk.holders,
          maxOk.titles
        );

      const [statusLast, credLast] = await registry.verify(maxOk.hashes[49]);
      expect(statusLast).to.equal(Status.Valid);
      expect(credLast.serial).to.equal(50);
    });

    it("30. mismatched array lengths revert LengthMismatch; empty batch reverts LengthMismatch", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);

      await expect(
        registry.connect(issuer1).issueBatch([], [], [], [], [])
      ).to.be.revertedWithCustomError(registry, "LengthMismatch");

      await expect(
        registry
          .connect(issuer1)
          .issueBatch([h("m1"), h("m2")], [0], [0, 0], [ethers.ZeroHash, ethers.ZeroHash], ["A", "B"])
      ).to.be.revertedWithCustomError(registry, "LengthMismatch");

      await expect(
        registry
          .connect(issuer1)
          .issueBatch([h("m1"), h("m2")], [0, 0], [0], [ethers.ZeroHash, ethers.ZeroHash], ["A", "B"])
      ).to.be.revertedWithCustomError(registry, "LengthMismatch");

      await expect(
        registry
          .connect(issuer1)
          .issueBatch([h("m1"), h("m2")], [0, 0], [0, 0], [ethers.ZeroHash], ["A", "B"])
      ).to.be.revertedWithCustomError(registry, "LengthMismatch");

      await expect(
        registry
          .connect(issuer1)
          .issueBatch([h("m1"), h("m2")], [0, 0], [0, 0], [ethers.ZeroHash, ethers.ZeroHash], ["A"])
      ).to.be.revertedWithCustomError(registry, "LengthMismatch");
    });

    it("31. one invalid item reverts the whole batch atomically", async function () {
      const { registry, issuer1 } = await loadFixture(deployFixture);
      const existing = h("already-exists");
      await registry
        .connect(issuer1)
        .issueCredential(existing, 0, 0, ethers.ZeroHash, "Existing");

      const h1 = h("atomic-1");
      const h2 = h("atomic-2");
      await expect(
        registry
          .connect(issuer1)
          .issueBatch(
            [h1, existing, h2],
            [0, 0, 0],
            [0, 0, 0],
            [ethers.ZeroHash, ethers.ZeroHash, ethers.ZeroHash],
            ["One", "Dup", "Two"]
          )
      ).to.be.revertedWithCustomError(registry, "DuplicateHash");

      expect((await registry.verify(h1))[0]).to.equal(Status.NotFound);
      expect((await registry.verify(h2))[0]).to.equal(Status.NotFound);
      expect((await registry.verifyBySerial(2))[0]).to.equal(Status.NotFound);
    });
  });

  describe("Safety", function () {
    it("32. sending ether to the contract reverts", async function () {
      const { registry, outsider } = await loadFixture(deployFixture);

      await expect(
        outsider.sendTransaction({
          to: await registry.getAddress(),
          value: ethers.parseEther("0.1"),
        })
      ).to.be.reverted;
    });
  });
});
